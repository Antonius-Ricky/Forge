export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

/** Phones get the Share sheet (Save to Files, Save Image, iCloud and so on); computers get normal downloads. */
export async function saveFiles(files: File[]): Promise<SaveResult> {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: files.length === 1 ? files[0].name : 'Forge' });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      throw error;
    }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return 'downloaded';
}

export function saveFile(name: string, text: string): Promise<SaveResult> {
  return saveFiles([new File([text], name, { type: 'application/json' })]);
}
