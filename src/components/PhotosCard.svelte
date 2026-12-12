<script lang="ts">
  import { shortDate } from '../lib/calc/progress';
  import { fitWithin, listPhotos, POSES, THUMB_SIDE, type Photo } from '../lib/device/photos';
  import AddPhotoSheet from './AddPhotoSheet.svelte';
  import CompareSheet from './CompareSheet.svelte';
  import PhotoSheet from './PhotoSheet.svelte';

  let { today, weights }: { today: string; weights: Map<string, number> } = $props();

  let photos = $state.raw<Photo[] | null>(null);
  let urls = $state.raw(new Map<string, { thumb: string; image: string }>());
  let failed = $state(false);
  let picker: HTMLInputElement;
  let adding = $state.raw<File | null>(null);
  let viewing = $state<string | null>(null);
  let comparing = $state(false);

  const viewed = $derived(photos?.find((p) => p.id === viewing) ?? null);
  const poseLabel = (photo: Photo) => POSES.find((p) => p.key === photo.pose)?.label ?? '';

  function revoke(map: Map<string, { thumb: string; image: string }>) {
    for (const { thumb, image } of map.values()) {
      URL.revokeObjectURL(thumb);
      URL.revokeObjectURL(image);
    }
  }

  async function load() {
    try {
      const list = await listPhotos();
      const next = new Map(list.map((p) => [p.id, { thumb: URL.createObjectURL(p.thumb), image: URL.createObjectURL(p.image) }]));
      revoke(urls);
      urls = next;
      photos = list;
      failed = false;
    } catch {
      failed = true;
    }
  }

  $effect(() => {
    load();
    return () => revoke(urls);
  });

  function picked() {
    const file = picker.files?.[0];
    picker.value = '';
    if (file) adding = file;
  }

  function changed() {
    adding = null;
    viewing = null;
    load();
  }
</script>

<section class="card" aria-labelledby="photos-heading">
  <h2 id="photos-heading">Photos</h2>
  <p class="muted">
    Stored on this phone only: not synced, and not in your backup file. Use Save a copy for any photo you want to keep.
  </p>

  {#if failed}
    <p role="alert">Forge can't open photo storage on this phone. This can happen in private browsing: open Forge normally and try again.</p>
  {:else if photos === null}
    <p role="status">Loading photos</p>
  {:else if photos.length === 0}
    <p class="muted">No photos yet. Front, side and back photos in the same light every few weeks show change the scale misses.</p>
  {:else}
    <ul class="grid">
      {#each photos as photo (photo.id)}
        {@const size = fitWithin(photo.width, photo.height, THUMB_SIDE)}
        <li>
          <button type="button" class="thumb" onclick={() => (viewing = photo.id)}>
            <img src={urls.get(photo.id)?.thumb} width={size.width} height={size.height} alt="" />
            <span>{poseLabel(photo)}<small>{shortDate(photo.date)}</small></span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <input bind:this={picker} class="sr-only" type="file" accept="image/*" tabindex="-1" aria-hidden="true" onchange={picked} />
  <div class="actions">
    <button type="button" class="primary" disabled={failed} onclick={() => picker.click()}>Add a photo</button>
    {#if photos && photos.length > 1}
      <button type="button" onclick={() => (comparing = true)}>Compare</button>
    {/if}
  </div>
</section>

{#if adding}
  <AddPhotoSheet file={adding} {today} onsaved={changed} onclose={() => (adding = null)} />
{:else if viewed}
  <PhotoSheet
    photo={viewed}
    url={urls.get(viewed.id)?.image ?? ''}
    weightKg={weights.get(viewed.date) ?? null}
    ondeleted={changed}
    onclose={() => (viewing = null)}
  />
{:else if comparing && photos && photos.length > 1}
  <CompareSheet {photos} {urls} {weights} onclose={() => (comparing = false)} />
{/if}

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .thumb {
    display: grid;
    width: 100%;
    gap: 4px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: none;
    text-align: left;
  }

  .thumb img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 4;
    object-fit: cover;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
  }

  .thumb:hover img {
    border-color: var(--accent);
  }

  .thumb span {
    font-size: 0.875rem;
    line-height: 1.3;
  }

  .thumb small {
    display: block;
    color: var(--muted);
    font-weight: 400;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .actions button {
    flex: 1 1 140px;
  }
</style>
