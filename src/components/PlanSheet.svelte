<script lang="ts">
  import { formatTarget, PLAN_LIMITS, WEEKDAYS } from '../lib/calc/plan';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    onclose,
    onedit,
  }: { data: ForgeData; forge: ForgeState; onclose: () => void; onedit: (routineId: string) => void } = $props();

  const id = $props.id();
  const plan = $derived(forge.plan);
  const nameOf = (exerciseId: string) => forge.exercises.find((e) => e.id === exerciseId)?.name ?? 'Deleted exercise';

  function create() {
    const routineId = data.newRoutineId();
    data.saveRoutine({ id: routineId, name: 'New routine', items: [] });
    onedit(routineId);
  }
</script>

<Sheet title="Weekly plan" {onclose}>
  {#if !plan}
    <p role="status">Loading your plan</p>
  {:else}
    <div class="week">
      {#each WEEKDAYS as day, index (day)}
        <div class="field">
          <label for="{id}-{index}">{day}</label>
          <select id="{id}-{index}" value={plan.week[index] ?? ''} onchange={(e) => data.setWeekday(index, e.currentTarget.value || null)}>
            <option value="">Rest</option>
            {#each plan.routines as routine (routine.id)}<option value={routine.id}>{routine.name}</option>{/each}
          </select>
        </div>
      {/each}
    </div>

    <h3>Routines</h3>
    <ul class="list">
      {#each plan.routines as routine (routine.id)}
        <li>
          <button type="button" class="row" onclick={() => onedit(routine.id)}>
            <span>
              {routine.name}
              <small>{routine.items.length ? routine.items.map((item) => `${nameOf(item.exerciseId)} ${formatTarget(item)}`).join(', ') : 'No exercises yet'}</small>
            </span>
            <span class="amount">Edit</span>
          </button>
        </li>
      {/each}
    </ul>
    <button type="button" disabled={plan.routines.length >= PLAN_LIMITS.routines} onclick={create}>New routine</button>
  {/if}
</Sheet>

<style>
  .week {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  small {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
</style>
