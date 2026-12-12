<script lang="ts">
  import { untrack } from 'svelte';
  import { LIBRARY } from '../lib/calc/muscles';
  import { formatKg } from '../lib/calc/training';
  import { LIMITS, readName, readNumber, readWhole } from '../lib/calc/validate';
  import type { Exercise, ForgeData } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    exercise,
    onclose,
    onsaved,
  }: {
    data: ForgeData;
    exercise?: Exercise;
    onclose: () => void;
    onsaved: (id: string, isNew: boolean) => void;
  } = $props();

  const id = $props.id();
  const original = untrack(() => exercise);
  let nameText = $state(original?.name ?? '');
  let minText = $state(original ? String(original.repMin) : '8');
  let maxText = $state(original ? String(original.repMax) : '12');
  let stepText = $state(original ? formatKg(original.stepKg) : '2.5');
  let libraryId = $state(original?.libraryId ?? '');
  const choices = [...LIBRARY].sort((a, b) => a.name.localeCompare(b.name));
  let tried = $state(false);

  const name = $derived(readName(nameText));
  const repMin = $derived(readWhole(minText, LIMITS.reps));
  const repMax = $derived(readWhole(maxText, LIMITS.reps));
  const stepKg = $derived(readNumber(stepText, LIMITS.stepKg));
  const rangeOk = $derived(repMin !== null && repMax !== null && repMin <= repMax);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (name === null || !rangeOk || stepKg === null) return;
    const saved = data.saveExercise({ name, repMin: repMin!, repMax: repMax!, stepKg, libraryId: libraryId || null }, original?.id);
    onsaved(saved, !original);
  }
</script>

<Sheet title={original ? 'Edit exercise' : 'New exercise'} {onclose}>
  <form class="stack" novalidate onsubmit={submit}>
    <div class="field">
      <label for="{id}-name">Name</label>
      <input id="{id}-name" autocomplete="off" maxlength={LIMITS.nameLength} aria-invalid={tried && name === null} bind:value={nameText} />
      {#if tried && name === null}
        <p class="error">Enter a name of up to 60 characters.</p>
      {/if}
    </div>

    <fieldset>
      <legend>Rep range</legend>
      <div class="pair">
        <div class="field">
          <label for="{id}-min">From</label>
          <input id="{id}-min" inputmode="numeric" autocomplete="off" aria-invalid={tried && !rangeOk} bind:value={minText} />
        </div>
        <div class="field">
          <label for="{id}-max">To</label>
          <input id="{id}-max" inputmode="numeric" autocomplete="off" aria-invalid={tried && !rangeOk} bind:value={maxText} />
        </div>
      </div>
      {#if tried && !rangeOk}
        <p class="error">Use whole reps from 1 to 100, with the first no higher than the second.</p>
      {/if}
    </fieldset>

    <div class="field">
      <label for="{id}-step">Weight step in kg</label>
      <input id="{id}-step" inputmode="decimal" autocomplete="off" aria-invalid={tried && stepKg === null} aria-describedby="{id}-step-help" bind:value={stepText} />
      <p id="{id}-step-help" class:error={tried && stepKg === null} class:muted={!tried || stepKg !== null}>
        Added when you hit the top of the range on every set. From 0.25 to 20.
      </p>
    </div>

    <div class="field">
      <label for="{id}-library">Photos and how-to</label>
      <select id="{id}-library" aria-describedby="{id}-library-help" bind:value={libraryId}>
        <option value="">None</option>
        {#each choices as entry (entry.id)}<option value={entry.id}>{entry.name}</option>{/each}
      </select>
      <p id="{id}-library-help" class="muted">Pick the closest match: it adds photos, steps and the muscles worked.</p>
    </div>

    <button type="submit" class="primary">{original ? 'Save exercise' : 'Add exercise'}</button>
  </form>
</Sheet>

<style>
  fieldset {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 6px;
    font-weight: 600;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
</style>
