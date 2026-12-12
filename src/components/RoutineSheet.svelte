<script lang="ts">
  import { PLAN_LIMITS, type PlanItem, type Routine } from '../lib/calc/plan';
  import { readName, readWhole } from '../lib/calc/validate';
  import type { Exercise, ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    routineId,
    onclose,
    onedit,
    oncreate,
  }: {
    data: ForgeData;
    forge: ForgeState;
    routineId: string;
    onclose: () => void;
    onedit: (exercise: Exercise) => void;
    oncreate: () => void;
  } = $props();

  const id = $props.id();
  const routine = $derived(forge.plan?.routines.find((r) => r.id === routineId) ?? null);
  const items = $derived(routine?.items ?? []);
  const nameOf = (exerciseId: string) => forge.exercises.find((e) => e.id === exerciseId);
  const others = $derived(forge.exercises.filter((e) => !items.some((item) => item.exerciseId === e.id)));
  let confirming = $state(false);
  let nameError = $state(false);

  function save(change: Partial<Routine>) {
    if (routine) data.saveRoutine({ ...routine, ...change });
  }

  function rename(event: Event) {
    const name = readName((event.currentTarget as HTMLInputElement).value);
    nameError = name === null;
    if (name) save({ name });
  }

  function setItem(index: number, change: Partial<PlanItem>) {
    save({ items: items.map((item, i) => (i === index ? { ...item, ...change } : item)) });
  }

  function number(event: Event, index: number, key: 'sets' | 'reps') {
    const input = event.currentTarget as HTMLInputElement;
    const value = readWhole(input.value, PLAN_LIMITS[key]);
    if (value === null) input.value = String(items[index][key]);
    else setItem(index, { [key]: value });
  }

  function move(index: number, by: number) {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    save({ items: next });
  }

  function remove() {
    data.deleteRoutine(routineId);
    onclose();
  }
</script>

<Sheet title={routine?.name ?? 'Routine'} {onclose}>
  {#if !routine}
    <p class="muted">This routine was deleted.</p>
  {:else}
    <div class="field">
      <label for="{id}-name">Name</label>
      <input id="{id}-name" autocomplete="off" maxlength="60" value={routine.name} aria-invalid={nameError} onchange={rename} />
      {#if nameError}<p class="error">Enter a name of up to 60 characters.</p>{/if}
    </div>

    {#if items.length === 0}
      <p class="muted">No exercises yet. Add some below.</p>
    {:else}
      <ol class="list">
        {#each items as item, index (item.exerciseId)}
          {@const exercise = nameOf(item.exerciseId)}
          <li class="item">
            <button type="button" class="row name" disabled={!exercise} onclick={() => exercise && onedit(exercise)}>
              <span>{exercise?.name ?? 'Deleted exercise'}</span>
            </button>
            <div class="numbers">
              <div class="field">
                <label for="{id}-{index}-sets">Sets</label>
                <input id="{id}-{index}-sets" inputmode="numeric" autocomplete="off" value={item.sets} onchange={(e) => number(e, index, 'sets')} />
              </div>
              <div class="field">
                <label for="{id}-{index}-reps">Reps</label>
                <input id="{id}-{index}-reps" inputmode="numeric" autocomplete="off" value={item.reps} onchange={(e) => number(e, index, 'reps')} />
              </div>
            </div>
            <div class="tools">
              <!-- The arrows are the action itself: they move the exercise in the list. -->
              <button type="button" aria-label="Move {exercise?.name ?? 'exercise'} up" disabled={index === 0} onclick={() => move(index, -1)}>↑</button>
              <button type="button" aria-label="Move {exercise?.name ?? 'exercise'} down" disabled={index === items.length - 1} onclick={() => move(index, 1)}>↓</button>
              <button type="button" aria-label="Remove {exercise?.name ?? 'exercise'} from this routine" onclick={() => save({ items: items.filter((_, i) => i !== index) })}>Remove</button>
            </div>
          </li>
        {/each}
      </ol>
    {/if}

    <h3>Add an exercise</h3>
    {#if others.length > 0 && items.length < PLAN_LIMITS.items}
      <ul class="list">
        {#each others as exercise (exercise.id)}
          <li>
            <button type="button" class="row" onclick={() => save({ items: [...items, { exerciseId: exercise.id, sets: 3, reps: exercise.repMin }] })}>
              <span>{exercise.name}</span>
              <span class="amount">Add</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <button type="button" onclick={oncreate}>Create a new exercise</button>

    {#if !confirming}
      <button type="button" onclick={() => (confirming = true)}>Delete this routine</button>
    {:else}
      <div class="card confirm" role="alert">
        <p>Delete {routine.name}? Days that used it become rest days. Logged workouts stay.</p>
        <button type="button" onclick={remove}>Delete for good</button>
        <button type="button" onclick={() => (confirming = false)}>Keep it</button>
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .item {
    display: grid;
    gap: 6px;
    padding-bottom: 10px;
  }

  .numbers {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .tools {
    display: grid;
    grid-template-columns: 48px 48px 1fr;
    gap: 8px;
  }

  .tools button {
    padding: 0;
  }

  .confirm {
    background: var(--bg);
  }
</style>
