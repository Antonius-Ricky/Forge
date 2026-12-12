<script lang="ts">
  import { untrack } from 'svelte';
  import { shortDate } from '../lib/calc/progress';
  import { daysBetween, formatKg } from '../lib/calc/training';
  import { POSES, type Photo } from '../lib/device/photos';
  import Sheet from './Sheet.svelte';

  let {
    photos,
    urls,
    weights,
    onclose,
  }: { photos: Photo[]; urls: Map<string, { image: string }>; weights: Map<string, number>; onclose: () => void } =
    $props();

  const id = $props.id();
  // Photos arrive newest first. Start with the newest, against the oldest of the same pose.
  const start = untrack(() => {
    const after = photos[0];
    const before = [...photos].reverse().find((p) => p.pose === after.pose && p.id !== after.id) ?? photos.at(-1)!;
    return { before: before.id, after: after.id };
  });
  let beforeId = $state(start.before);
  let afterId = $state(start.after);

  const label = (photo: Photo) => `${shortDate(photo.date)}, ${POSES.find((p) => p.key === photo.pose)?.label}`;
  const before = $derived(photos.find((p) => p.id === beforeId) ?? photos.at(-1)!);
  const after = $derived(photos.find((p) => p.id === afterId) ?? photos[0]);
  const days = $derived(Math.abs(daysBetween(before.date, after.date)));
  const weightChange = $derived.by(() => {
    const a = weights.get(before.date);
    const b = weights.get(after.date);
    if (a === undefined || b === undefined) return '';
    const change = Math.round((b - a) * 10) / 10;
    return change === 0 ? ' Same weight.' : ` Weight ${change > 0 ? '+' : '−'}${formatKg(Math.abs(change))} kg.`;
  });
</script>

<Sheet title="Compare photos" {onclose}>
  <div class="pickers">
    <div class="field">
      <label for="{id}-before">Before</label>
      <select id="{id}-before" bind:value={beforeId}>
        {#each photos as photo (photo.id)}<option value={photo.id}>{label(photo)}</option>{/each}
      </select>
    </div>
    <div class="field">
      <label for="{id}-after">After</label>
      <select id="{id}-after" bind:value={afterId}>
        {#each photos as photo (photo.id)}<option value={photo.id}>{label(photo)}</option>{/each}
      </select>
    </div>
  </div>

  <div class="pair">
    {#each [before, after] as photo, i (i)}
      <figure>
        <img src={urls.get(photo.id)?.image} width={photo.width} height={photo.height} alt="{i === 0 ? 'Before' : 'After'}: {label(photo)}" />
        <figcaption>
          {shortDate(photo.date)}
          {#if weights.has(photo.date)}<span class="muted">{formatKg(weights.get(photo.date)!)}&nbsp;kg</span>{/if}
        </figcaption>
      </figure>
    {/each}
  </div>
  <p role="status">{days === 1 ? '1 day' : `${days} days`} apart.{weightChange}</p>
</Sheet>

<style>
  .pickers,
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  /* Two dropdowns share one row, so they get less padding. */
  select {
    padding: 0 8px;
  }

  figure {
    display: grid;
    gap: 4px;
    margin: 0;
    min-width: 0;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 4;
    object-fit: cover;
    border-radius: 8px;
    background: var(--bg);
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px;
    font-size: 0.875rem;
  }
</style>
