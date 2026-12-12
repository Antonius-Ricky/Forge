<script lang="ts">
  import { exerciseImage, LIBRARY, libraryEntry, MUSCLES, musclesOf, type LibraryExercise } from '../lib/calc/muscles';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    shownIds,
    onclose,
  }: { data: ForgeData; forge: ForgeState; shownIds: string[]; onclose: () => void } = $props();

  let query = $state('');
  const term = $derived(query.trim().toLowerCase());
  const mainMuscle = (entry: LibraryExercise | null) =>
    MUSCLES.find((m) => m.key === musclesOf(entry).primary[0])?.label ?? '';
  const matches = (name: string, entry: LibraryExercise | null) =>
    !term || name.toLowerCase().includes(term) || mainMuscle(entry).toLowerCase().includes(term);

  const own = $derived(
    forge.exercises.filter((e) => !shownIds.includes(e.id) && matches(e.name, libraryEntry(e.libraryId))),
  );
  const library = $derived(
    LIBRARY.filter((entry) => !forge.exercises.some((e) => e.libraryId === entry.id) && matches(entry.name, entry)),
  );

  function addOwn(exerciseId: string) {
    data.addExtraToday(exerciseId);
    onclose();
  }

  function addFromLibrary(entry: LibraryExercise) {
    const exerciseId = data.saveExercise({ name: entry.name, repMin: 8, repMax: 12, stepKg: 2.5, libraryId: entry.id });
    data.addExtraToday(exerciseId);
    onclose();
  }
</script>

{#snippet row(name: string, entry: LibraryExercise | null, onpick: () => void)}
  <li>
    <button type="button" class="row" onclick={onpick}>
      {#if entry}<img src={exerciseImage(entry.id, 0)} width="850" height="567" alt="" loading="lazy" />{:else}<span class="blank"></span>{/if}
      <span class="name">{name}<small>{mainMuscle(entry) || 'No photo linked'}</small></span>
      <span class="amount">Add</span>
    </button>
  </li>
{/snippet}

<Sheet title="Add to today" {onclose}>
  <div class="field">
    <label for="extra-search">Find by name or muscle</label>
    <input id="extra-search" type="search" autocomplete="off" bind:value={query} />
  </div>
  {#if own.length}
    <h3>Your exercises</h3>
    <ul class="list">
      {#each own as exercise (exercise.id)}
        {@render row(exercise.name, libraryEntry(exercise.libraryId), () => addOwn(exercise.id))}
      {/each}
    </ul>
  {/if}
  {#if library.length}
    <h3>From the exercise library</h3>
    <ul class="list">
      {#each library as entry (entry.id)}
        {@render row(entry.name, entry, () => addFromLibrary(entry))}
      {/each}
    </ul>
  {/if}
  {#if !own.length && !library.length}
    <p class="muted">Nothing matches "{query.trim()}".</p>
  {/if}
</Sheet>

<style>
  .row img,
  .blank {
    flex: none;
    width: 44px;
    height: 44px;
    object-fit: cover;
    border-radius: 50%;
    background: #fff;
  }

  .blank {
    background: var(--border);
  }

  .name {
    flex: 1;
    min-width: 0;
  }
</style>
