<script lang="ts">
  import AddExtraSheet from '../components/AddExtraSheet.svelte';
  import DaySheet from '../components/DaySheet.svelte';
  import ExerciseCard from '../components/ExerciseCard.svelte';
  import ExerciseFormSheet from '../components/ExerciseFormSheet.svelte';
  import GuideSheet from '../components/GuideSheet.svelte';
  import PlanSheet from '../components/PlanSheet.svelte';
  import RoutineSheet from '../components/RoutineSheet.svelte';
  import SetSheet from '../components/SetSheet.svelte';
  import SummarySheet from '../components/SummarySheet.svelte';
  import { addDays } from '../lib/calc/dates';
  import { exerciseImage, libraryEntry, suggestions, type Suggestion } from '../lib/calc/muscles';
  import { routineOn, WEEKDAYS, weekdayIndex, type PlanItem } from '../lib/calc/plan';
  import type { Exercise, ForgeData, ForgeState } from '../lib/data/forgeData';

  let { data, forge }: { data: ForgeData; forge: ForgeState } = $props();

  type Open =
    | { kind: 'day' }
    | { kind: 'plan' }
    | { kind: 'routine'; routineId: string }
    | { kind: 'extra' }
    | { kind: 'summary' }
    | { kind: 'guide'; exerciseId: string }
    | { kind: 'set'; exerciseId: string; index: number }
    | { kind: 'exercise'; exercise?: Exercise; routineId: string };

  let open = $state<Open | null>(null);

  const routine = $derived(forge.routine);
  const weekday = $derived(WEEKDAYS[weekdayIndex(forge.today)]);
  const tomorrow = $derived(forge.plan ? routineOn(forge.plan, addDays(forge.today, 1)) : null);
  const fallback = (id: string, name: string): Exercise => ({ id, name, repMin: 8, repMax: 12, stepKg: 2.5, libraryId: null });

  const planned = $derived(
    (routine?.items ?? []).flatMap((target: PlanItem) => {
      const exercise = forge.exercises.find((e) => e.id === target.exerciseId);
      return exercise ? [{ exercise, target }] : [];
    }),
  );
  // Added for today, plus anything logged today that is not in the routine.
  const extra = $derived.by(() => {
    const ids = [...forge.extras];
    for (const entry of forge.workout?.exercises ?? []) {
      if (!ids.includes(entry.exerciseId) && !planned.some((p) => p.exercise.id === entry.exerciseId)) ids.push(entry.exerciseId);
    }
    return ids
      .filter((id) => !planned.some((p) => p.exercise.id === id))
      .map((id) => {
        const logged = forge.workout?.exercises.find((e) => e.exerciseId === id);
        return forge.exercises.find((e) => e.id === id) ?? fallback(id, logged?.name ?? 'Exercise');
      });
  });
  const shownIds = $derived([...planned.map((p) => p.exercise.id), ...extra.map((e) => e.id)]);
  const logged = $derived(forge.workout?.exercises.length ?? 0);
  const waiting = $derived(suggestions(forge.workouts, forge.exercises, forge.today).filter((s) => !s.exerciseId || !shownIds.includes(s.exerciseId)));

  const guide = $derived.by(() => {
    if (open?.kind !== 'guide') return null;
    const exerciseId = open.exerciseId;
    const exercise = forge.exercises.find((e) => e.id === exerciseId);
    const entry = libraryEntry(exercise?.libraryId);
    return exercise && entry ? { exercise, entry } : null;
  });

  const editing = $derived.by(() => {
    if (open?.kind !== 'set') return null;
    const { exerciseId, index } = open;
    const entry = forge.workout?.exercises.find((e) => e.exerciseId === exerciseId);
    const set = entry?.sets[index];
    return entry && set ? { exerciseId, index, set, name: entry.name } : null;
  });

  function addSuggestion(suggestion: Suggestion) {
    const entry = libraryEntry(suggestion.libraryId)!;
    const exerciseId =
      suggestion.exerciseId ?? data.saveExercise({ name: entry.name, repMin: 8, repMax: 12, stepKg: 2.5, libraryId: entry.id });
    data.addExtraToday(exerciseId);
  }

  function finish() {
    data.finishWorkout();
    open = { kind: 'summary' };
  }

  const finishedAt = $derived(forge.workout?.finishedAt ?? null);

  function savedExercise(id: string, isNew: boolean, routineId: string) {
    const target = forge.plan?.routines.find((r) => r.id === routineId);
    if (isNew && target) data.saveRoutine({ ...target, items: [...target.items, { exerciseId: id, sets: 3, reps: 8 }] });
    open = { kind: 'routine', routineId };
  }
</script>

<section class="card day" aria-labelledby="day-heading">
  <p class="muted">{weekday}</p>
  <h2 id="day-heading" class="figure">{routine ? routine.name : 'Rest day'}</h2>
  <p class="muted">
    {#if routine}
      {logged} of {shownIds.length} exercises logged.
    {:else}
      Recovery is part of the plan.
    {/if}
    Tomorrow: {tomorrow ? tomorrow.name : 'rest'}.
  </p>
  <div class="actions">
    <button type="button" onclick={() => (open = { kind: 'day' })}>Swap today</button>
    <button type="button" onclick={() => (open = { kind: 'plan' })}>Edit weekly plan</button>
  </div>
</section>

{#if routine && planned.length === 0}
  <p class="muted">This routine has no exercises yet. Edit the weekly plan to add some.</p>
{/if}

{#each planned as { exercise, target } (exercise.id)}
  <ExerciseCard
    {data}
    {forge}
    {exercise}
    {target}
    oneditset={(index) => (open = { kind: 'set', exerciseId: exercise.id, index })}
    onguide={() => (open = { kind: 'guide', exerciseId: exercise.id })}
  />
{/each}
{#each extra as exercise (exercise.id)}
  <ExerciseCard
    {data}
    {forge}
    {exercise}
    oneditset={(index) => (open = { kind: 'set', exerciseId: exercise.id, index })}
    onguide={() => (open = { kind: 'guide', exerciseId: exercise.id })}
    onremove={forge.extras.includes(exercise.id) ? () => data.removeExtraToday(exercise.id) : undefined}
  />
{/each}

<button type="button" onclick={() => (open = { kind: 'extra' })}>
  {routine ? 'Add an exercise to today' : 'Train anyway: add an exercise'}
</button>

{#if forge.workout && finishedAt}
  <section class="card done" aria-labelledby="done-heading">
    <h2 id="done-heading">Workout finished</h2>
    <p class="muted">
      At {new Date(finishedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}. Logging another set
      opens it again.
    </p>
    <button type="button" onclick={() => (open = { kind: 'summary' })}>See summary</button>
  </section>
{:else if forge.workout}
  <button type="button" class="primary" onclick={finish}>Finish workout</button>
{/if}

{#if waiting.length}
  <section class="card" aria-labelledby="waiting-heading">
    <h2 id="waiting-heading">Not trained lately</h2>
    <p class="muted">Main muscles you haven't worked in a week or more. Add one to today if you have the energy.</p>
    <ul class="list">
      {#each waiting as suggestion (suggestion.muscle)}
        <li class="suggestion">
          <img src={exerciseImage(suggestion.libraryId, 0)} width="850" height="567" alt="" loading="lazy" />
          <span class="text">
            <strong>{suggestion.label}</strong>
            <small>{suggestion.daysSince === null ? 'Not trained yet' : `Last trained ${suggestion.daysSince} days ago`}. Try {suggestion.name}.</small>
          </span>
          <button type="button" aria-label="Add {suggestion.name} to today" onclick={() => addSuggestion(suggestion)}>Add</button>
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if open?.kind === 'day'}
  <DaySheet {data} {forge} onclose={() => (open = null)} />
{:else if open?.kind === 'plan'}
  <PlanSheet {data} {forge} onclose={() => (open = null)} onedit={(routineId) => (open = { kind: 'routine', routineId })} />
{:else if open?.kind === 'routine'}
  {@const routineId = open.routineId}
  <RoutineSheet
    {data}
    {forge}
    {routineId}
    onclose={() => (open = { kind: 'plan' })}
    onedit={(exercise) => (open = { kind: 'exercise', exercise, routineId })}
    oncreate={() => (open = { kind: 'exercise', routineId })}
  />
{:else if open?.kind === 'exercise'}
  {@const routineId = open.routineId}
  <ExerciseFormSheet
    {data}
    exercise={open.exercise}
    onclose={() => (open = { kind: 'routine', routineId })}
    onsaved={(id, isNew) => savedExercise(id, isNew, routineId)}
  />
{:else if open?.kind === 'summary'}
  <SummarySheet {forge} onclose={() => (open = null)} />
{:else if open?.kind === 'extra'}
  <AddExtraSheet {data} {forge} {shownIds} onclose={() => (open = null)} />
{:else if guide}
  <GuideSheet entry={guide.entry} title={guide.exercise.name} onclose={() => (open = null)} />
{:else if editing}
  <SetSheet
    {data}
    exerciseId={editing.exerciseId}
    name={editing.name}
    index={editing.index}
    set={editing.set}
    onclose={() => (open = null)}
  />
{/if}

<style>
  .day h2 {
    color: var(--accent);
    font-size: clamp(2.5rem, 13vw, 3.5rem);
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .actions button {
    flex: 1 1 140px;
  }

  .done {
    border-color: var(--accent);
  }

  .suggestion {
    display: grid;
    grid-template-columns: 48px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
  }

  .suggestion img {
    width: 48px;
    height: 48px;
    object-fit: cover;
    border-radius: 50%;
    background: #fff;
  }

  .text {
    display: grid;
    min-width: 0;
  }

  .text small {
    color: var(--muted);
    font-size: 0.875rem;
  }
</style>
