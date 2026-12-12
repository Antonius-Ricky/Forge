<script lang="ts">
  import { exerciseImage, MUSCLES, musclesOf, type LibraryExercise } from '../lib/calc/muscles';
  import Sheet from './Sheet.svelte';

  let { entry, title, onclose }: { entry: LibraryExercise; title: string; onclose: () => void } = $props();

  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing = $state(!reduced);
  let frame = $state(0);
  const muscles = $derived(musclesOf(entry));
  const label = (key: string) => MUSCLES.find((m) => m.key === key)?.label ?? key;

  // Two photos, start and end, swapped like a slow flip book.
  $effect(() => {
    if (!playing) return;
    const timer = setInterval(() => (frame = frame === 0 ? 1 : 0), 1200);
    return () => clearInterval(timer);
  });
</script>

<Sheet {title} {onclose}>
  {#if playing}
    <div class="stage">
      {#each [0, 1] as i (i)}
        <img src={exerciseImage(entry.id, i)} width="850" height="567" alt={i === 0 ? 'Start position' : 'End position'} class:shown={frame === i} />
      {/each}
      <span class="badge">{frame === 0 ? 'Start' : 'End'}</span>
    </div>
  {:else}
    <div class="frames">
      {#each [0, 1] as i (i)}
        <figure>
          <img src={exerciseImage(entry.id, i)} width="850" height="567" alt={i === 0 ? 'Start position' : 'End position'} />
          <figcaption>{i === 0 ? 'Start' : 'End'}</figcaption>
        </figure>
      {/each}
    </div>
  {/if}
  <button type="button" onclick={() => (playing = !playing)}>{playing ? 'Pause and show both' : 'Play the movement'}</button>

  <div class="muscles">
    <p><span class="muted">Main</span> {muscles.primary.map(label).join(', ')}</p>
    {#if muscles.secondary.length}<p><span class="muted">Also works</span> {muscles.secondary.map(label).join(', ')}</p>{/if}
    <p><span class="muted">Equipment</span> {entry.equipment}</p>
  </div>

  <h3>How to do it</h3>
  <ol class="steps">
    {#each entry.instructions as step, i (i)}<li>{step}</li>{/each}
  </ol>
  <p class="muted credit">Photos and steps: Free Exercise DB, public domain.</p>
</Sheet>

<style>
  .stage {
    position: relative;
    display: grid;
    overflow: hidden;
    border-radius: var(--radius);
    background: #fff;
  }

  .stage img {
    grid-area: 1 / 1;
    width: 100%;
    height: auto;
    opacity: 0;
    transition: opacity 300ms ease;
  }

  .stage img.shown {
    opacity: 1;
  }

  .badge {
    position: absolute;
    left: 8px;
    bottom: 8px;
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--bg);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .frames {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  figure {
    display: grid;
    gap: 4px;
    margin: 0;
  }

  .frames img {
    width: 100%;
    height: auto;
    border-radius: 8px;
    background: #fff;
  }

  figcaption {
    font-size: 0.875rem;
  }

  .muscles {
    display: grid;
    gap: 4px;
  }

  .muscles span {
    display: inline-block;
    min-width: 6.5em;
  }

  .steps {
    display: grid;
    gap: 8px;
    margin: 0;
    padding-left: 1.4em;
  }

  .credit {
    font-size: 0.875rem;
  }
</style>
