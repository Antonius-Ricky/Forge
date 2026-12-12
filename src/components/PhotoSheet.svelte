<script lang="ts">
  import { longDate } from '../lib/calc/progress';
  import { formatKg } from '../lib/calc/training';
  import { saveFiles } from '../lib/device/files';
  import { deletePhoto, photoFileName, POSES, type Photo } from '../lib/device/photos';
  import Sheet from './Sheet.svelte';

  let {
    photo,
    url,
    weightKg,
    ondeleted,
    onclose,
  }: { photo: Photo; url: string; weightKg: number | null; ondeleted: () => void; onclose: () => void } = $props();

  let confirming = $state(false);
  let message = $state('');
  const poseLabel = $derived(POSES.find((p) => p.key === photo.pose)?.label ?? '');

  async function saveCopy() {
    message = '';
    try {
      const result = await saveFiles([new File([photo.image], photoFileName(photo), { type: 'image/jpeg' })]);
      message = result === 'cancelled' ? '' : result === 'shared' ? 'Shared.' : `Saved ${photoFileName(photo)}.`;
    } catch {
      message = 'The copy could not be saved. Try again.';
    }
  }

  async function remove() {
    await deletePhoto(photo.id);
    ondeleted();
  }
</script>

<Sheet title="{poseLabel} photo" {onclose}>
  <img class="photo" src={url} width={photo.width} height={photo.height} alt="{poseLabel} progress photo from {longDate(photo.date)}" />
  <p>
    {longDate(photo.date)}{#if weightKg !== null}<span class="muted">. Weight that day: {formatKg(weightKg)}&nbsp;kg</span>{/if}
  </p>
  <button type="button" onclick={saveCopy}>Save a copy</button>
  {#if message}<p role="status" class="muted">{message}</p>{/if}

  {#if !confirming}
    <button type="button" onclick={() => (confirming = true)}>Delete photo</button>
  {:else}
    <div class="card confirm" role="alert">
      <p>Delete this photo? It is stored only on this phone, so it can't be brought back.</p>
      <button type="button" onclick={remove}>Delete for good</button>
      <button type="button" onclick={() => (confirming = false)}>Keep it</button>
    </div>
  {/if}
</Sheet>

<style>
  .photo {
    display: block;
    width: 100%;
    height: auto;
    max-height: 60dvh;
    object-fit: contain;
    border-radius: var(--radius);
    background: var(--bg);
  }

  .confirm {
    background: var(--bg);
  }
</style>
