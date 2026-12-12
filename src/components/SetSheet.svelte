<script lang="ts">
  import { untrack } from 'svelte';
  import { formatKg, type SetEntry } from '../lib/calc/training';
  import { LIMITS, readNumber, readWhole } from '../lib/calc/validate';
  import type { ForgeData } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    exerciseId,
    name,
    index,
    set,
    onclose,
  }: {
    data: ForgeData;
    exerciseId: string;
    name: string;
    index: number;
    set: SetEntry;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  let kgText = $state(untrack(() => formatKg(set.kg)));
  let repsText = $state(untrack(() => String(set.reps)));
  let tried = $state(false);
  const kg = $derived(readNumber(kgText, LIMITS.setKg));
  const reps = $derived(readWhole(repsText, LIMITS.reps));
  const invalid = $derived(tried && (kg === null || reps === null));

  function save(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (kg === null || reps === null) return;
    data.updateSet(exerciseId, index, { kg, reps });
    onclose();
  }

  function remove() {
    data.removeSet(exerciseId, index);
    onclose();
  }
</script>

<Sheet title="{name}, set {index + 1}" {onclose}>
  <form class="stack" novalidate onsubmit={save}>
    <div class="pair">
      <div class="field">
        <label for="{id}-kg">kg</label>
        <input id="{id}-kg" inputmode="decimal" autocomplete="off" aria-invalid={invalid && kg === null} bind:value={kgText} />
      </div>
      <div class="field">
        <label for="{id}-reps">Reps</label>
        <input id="{id}-reps" inputmode="numeric" autocomplete="off" aria-invalid={invalid && reps === null} bind:value={repsText} />
      </div>
    </div>
    {#if invalid}
      <p class="error" role="alert">Enter kg from 0 to 500 and whole reps from 1 to 100.</p>
    {/if}
    <button type="submit" class="primary">Save set</button>
    <button type="button" onclick={remove}>Delete set</button>
  </form>
</Sheet>

<style>
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
</style>
