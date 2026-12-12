<script lang="ts">
  import { untrack } from 'svelte';
  import { dateFromKey } from '../lib/calc/dates';
  import {
    bestsFor,
    estimatedMax,
    formatKg,
    formatSets,
    lastSession,
    nextStep,
  } from '../lib/calc/training';
  import { exerciseImage, libraryEntry } from '../lib/calc/muscles';
  import { formatTarget, type PlanItem } from '../lib/calc/plan';
  import { LIMITS, readNumber, readWhole } from '../lib/calc/validate';
  import type { Exercise, ForgeData, ForgeState } from '../lib/data/forgeData';
  import { startRest } from '../lib/device/restTimer.svelte';

  let {
    data,
    forge,
    exercise,
    target,
    oneditset,
    onguide,
    onremove,
  }: {
    data: ForgeData;
    forge: ForgeState;
    exercise: Exercise;
    /** The plan's sets and reps; absent for exercises added for today only. */
    target?: PlanItem;
    oneditset: (index: number) => void;
    onguide: () => void;
    /** Only for exercises added for today, before any set is logged. */
    onremove?: () => void;
  } = $props();

  const entry = $derived(libraryEntry(exercise.libraryId));

  const id = $props.id();
  const last = $derived(lastSession(forge.workouts, exercise.id, forge.today));
  const hint = $derived(last ? nextStep(last.sets, exercise.repMax, exercise.stepKg) : null);
  const sets = $derived(
    forge.workout?.exercises.find((entry) => entry.exerciseId === exercise.id)?.sets ?? [],
  );
  const lastDate = $derived(
    last
      ? dateFromKey(last.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
      : '',
  );

  // Starts from today's last set, else the suggested weight; later sets keep what was typed.
  let kgText = $state(
    untrack(() => {
      const previous = sets.at(-1);
      if (previous) return formatKg(previous.kg);
      return hint ? formatKg(hint.kg) : '';
    }),
  );
  let repsText = $state(untrack(() => (sets.at(-1) ? String(sets.at(-1)!.reps) : '')));
  let tried = $state(false);
  let record = $state('');

  const kg = $derived(readNumber(kgText, LIMITS.setKg));
  const reps = $derived(readWhole(repsText, LIMITS.reps));
  const invalid = $derived(tried && (kg === null || reps === null));

  function log(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (kg === null || reps === null) return;
    const beaten = data.addSet(exercise, { kg, reps });
    tried = false;
    if (beaten === 'kg') record = `New best weight: ${formatKg(kg)} kg`;
    else if (beaten === 'estimatedMax') {
      record = `New best estimated max: ${Math.round(estimatedMax({ kg, reps }))} kg`;
    } else record = '';
    if (beaten) window.dispatchEvent(new Event('forge:record'));
    startRest(forge.profile?.restSeconds ?? 120);
  }

  const best = $derived(bestsFor(forge.workouts, exercise.id));
</script>

<section class="card" aria-labelledby="{id}-name">
  <div class="head">
    {#if entry}
      <img class="thumb" src={exerciseImage(entry.id, 0)} width="850" height="567" alt="" loading="lazy" />
    {/if}
    <div class="title">
      <h2 id="{id}-name">{exercise.name}</h2>
      <span class="muted">
        {target ? `Plan: ${formatTarget(target)}, ` : 'Added for today, '}{exercise.repMin} to {exercise.repMax} reps
        ({sets.length}{target ? ` of ${target.sets}` : ''} {sets.length === 1 && !target ? 'set' : 'sets'} done)
      </span>
    </div>
  </div>
  <div class="tools">
    {#if entry}<button type="button" onclick={onguide}>How to do it</button>{/if}
    {#if onremove && sets.length === 0}<button type="button" onclick={onremove}>Remove from today</button>{/if}
  </div>

  {#if last}
    <p class="muted">Last time, {lastDate}: {formatSets(last.sets)}</p>
  {/if}

  <p>
    {#if !hint}
      First time: pick a weight you can lift for {exercise.repMin} to {exercise.repMax} reps.
    {:else if hint.increase}
      <strong class="up">Try {formatKg(hint.kg)} kg.</strong> Every set reached {exercise.repMax} reps last time.
    {:else}
      Stay at {formatKg(hint.kg)} kg and beat last time's reps.
    {/if}
  </p>

  {#if sets.length > 0}
    <ol class="list">
      {#each sets as set, index (index)}
        <li>
          <button type="button" class="row" onclick={() => oneditset(index)}>
            <span>Set {index + 1}</span>
            <span class="amount">{formatKg(set.kg)} kg × {set.reps}</span>
          </button>
        </li>
      {/each}
    </ol>
  {/if}

  {#if record}
    <p class="record" role="status">{record}</p>
  {/if}

  <form class="log" novalidate onsubmit={log}>
    <div class="field">
      <label for="{id}-kg">kg</label>
      <input
        id="{id}-kg"
        inputmode="decimal"
        autocomplete="off"
        aria-invalid={invalid && kg === null}
        aria-describedby={invalid ? `${id}-error` : undefined}
        bind:value={kgText}
      />
    </div>
    <div class="field">
      <label for="{id}-reps">Reps</label>
      <input
        id="{id}-reps"
        inputmode="numeric"
        autocomplete="off"
        aria-invalid={invalid && reps === null}
        aria-describedby={invalid ? `${id}-error` : undefined}
        bind:value={repsText}
      />
    </div>
    <button type="submit">Log set</button>
  </form>
  {#if invalid}
    <p id="{id}-error" class="error">Enter kg from 0 to 500 and whole reps from 1 to 100.</p>
  {/if}

  {#if best}
    <p class="muted best">Best: {formatKg(best.kg)} kg, estimated max {Math.round(best.estimatedMax)} kg</p>
  {/if}
</section>

<style>
  .head {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 12px;
  }

  .title {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .title h2 {
    overflow-wrap: anywhere;
  }

  .title span {
    font-size: 0.875rem;
  }

  /* The photos have white backgrounds; a round crop keeps them calm on the dark card. */
  .thumb {
    width: 64px;
    height: 64px;
    object-fit: cover;
    border-radius: 50%;
    background: #fff;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .tools:empty {
    display: none;
  }

  .tools button {
    flex: 1 1 140px;
  }

  .up,
  .record {
    color: var(--accent);
  }

  .record {
    font-weight: 600;
  }

  .log {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: end;
    gap: 12px;
  }

  .log button {
    padding: 0 16px;
  }

  .best {
    font-size: 0.875rem;
  }
</style>
