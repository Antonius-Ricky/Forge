<script lang="ts">
  import { WEEKDAYS, weekdayIndex } from '../lib/calc/plan';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let { data, forge, onclose }: { data: ForgeData; forge: ForgeState; onclose: () => void } = $props();

  const plan = $derived(forge.plan);
  const weekday = $derived(WEEKDAYS[weekdayIndex(forge.today)]);
  const planned = $derived(plan?.routines.find((r) => r.id === plan.week[weekdayIndex(forge.today)]) ?? null);
  const swapped = $derived(plan?.today?.date === forge.today && plan.today.swapped);
  const current = $derived(forge.routine?.id ?? null);

  function pick(routineId: string | null) {
    data.swapToday(routineId);
    onclose();
  }
</script>

<Sheet title="Today's routine" {onclose}>
  <p class="muted">
    Your plan says {planned ? planned.name : 'rest'} on {weekday}. A swap changes today only; the rest of the week stays the same.
  </p>
  <div class="choices-list">
    {#each plan?.routines ?? [] as routine (routine.id)}
      <button
        type="button"
        class:primary={routine.id === current}
        aria-pressed={routine.id === current}
        onclick={() => pick(routine.id)}
      >
        {routine.name}
      </button>
    {/each}
    <button type="button" class:primary={current === null} aria-pressed={current === null} onclick={() => pick(null)}>Rest</button>
  </div>
  {#if swapped}
    <button
      type="button"
      onclick={() => {
        data.unswapToday();
        onclose();
      }}
    >
      Back to the plan ({planned ? planned.name : 'Rest'})
    </button>
  {/if}
</Sheet>

<style>
  .choices-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
</style>
