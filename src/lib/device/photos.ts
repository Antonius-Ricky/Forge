/** Progress photos live only in this phone's own storage: never uploaded, never in the backup file. */

export const POSES = [
  { key: 'front', label: 'Front' },
  { key: 'side', label: 'Side' },
  { key: 'back', label: 'Back' },
] as const;
export type Pose = (typeof POSES)[number]['key'];

export interface Photo {
  id: string;
  date: string;
  pose: Pose;
  createdAt: number;
  width: number;
  height: number;
  image: Blob;
  thumb: Blob;
}

export const MAX_SIDE = 1600;
export const THUMB_SIDE = 400;
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;

const DB_NAME = 'forge-photos';
const STORE = 'photos';

/** The largest size that fits inside max x max, keeping the shape. Never enlarges. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** True when JPEG bytes carry an EXIF block, where cameras put GPS location. */
export function hasExif(bytes: Uint8Array): boolean {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let i = 2;
  while (i + 4 < bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1];
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    // APP1 starting with "Exif".
    if (marker === 0xe1 && String.fromCharCode(...bytes.slice(i + 4, i + 8)) === 'Exif') return true;
    if (marker === 0xda) return false;
    i += 2 + length;
  }
  return false;
}

export function photoFileName(photo: Pick<Photo, 'date' | 'pose'>, index = 0): string {
  return `forge-${photo.date}-${photo.pose}${index ? `-${index + 1}` : ''}.jpg`;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/** Newest date first; photos of the same date by the order they were added. */
export async function listPhotos(): Promise<Photo[]> {
  const photos = await run('readonly', (store) => store.getAll() as IDBRequest<Photo[]>);
  return photos.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export const savePhoto = (photo: Photo) => run('readwrite', (store) => store.put(photo));
export const deletePhoto = (id: string) => run('readwrite', (store) => store.delete(id));
export const countPhotos = () => run('readonly', (store) => store.count());

export function deleteAllPhotos(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    // Another open tab can hold the database; it is deleted once that tab lets go.
    request.onblocked = () => resolve();
  });
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older Safari: let an <img> decode it instead.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function encode(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('No canvas'));
  context.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode'))), 'image/jpeg', quality),
  );
}

/**
 * Shrinks a photo and redraws it as a fresh JPEG. Redrawing keeps only the pixels,
 * so location and camera details in the original file are left behind.
 */
export async function preparePhoto(file: File): Promise<{ image: Blob; thumb: Blob; width: number; height: number }> {
  if (!file.type.startsWith('image/') && file.type !== '') throw new Error('not-image');
  if (file.size > MAX_INPUT_BYTES) throw new Error('too-big');
  const source = await decode(file);
  const full = fitWithin(source.width, source.height, MAX_SIDE);
  const small = fitWithin(source.width, source.height, THUMB_SIDE);
  const [image, thumb] = await Promise.all([
    encode(source, full.width, full.height, 0.85),
    encode(source, small.width, small.height, 0.75),
  ]);
  if ('close' in source) source.close();
  return { image, thumb, width: full.width, height: full.height };
}

/** Asks the browser not to clear Forge's storage when space runs low. */
export async function askToKeepStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * A small JPEG of a food photo as a data URL, to sync with a stock item. Redrawn like progress photos,
 * so location details are dropped; made smaller again if the first try is too large to store.
 */
export async function prepareFoodPhoto(file: File, maxChars: number): Promise<string> {
  if (!file.type.startsWith('image/') && file.type !== '') throw new Error('not-image');
  if (file.size > MAX_INPUT_BYTES) throw new Error('too-big');
  const source = await decode(file);
  try {
    for (const [side, quality] of [[480, 0.72], [360, 0.6], [280, 0.5]] as const) {
      const size = fitWithin(source.width, source.height, side);
      const url = await asDataUrl(await encode(source, size.width, size.height, quality));
      if (url.length <= maxChars) return url;
    }
    throw new Error('too-big');
  } finally {
    if ('close' in source) source.close();
  }
}
