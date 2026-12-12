<script lang="ts">
  import { dateFromKey } from '../lib/calc/dates';
  import { libraryEntry, MUSCLES, musclesOf, recovery, type ExerciseLink, type Muscle } from '../lib/calc/muscles';
  import type { Routine } from '../lib/calc/plan';
  import { daysBetween, type WorkoutLike } from '../lib/calc/training';
  import BodyMap, { RECOVERY_COLORS } from './BodyMap.svelte';

  let {
    workouts,
    exercises,
    today,
    routine,
  }: { workouts: readonly WorkoutLike[]; exercises: readonly ExerciseLink[]; today: string; routine: Routine | null } =
    $props();

  const state = $derived(recovery(workouts, exercises, today));
  const colors = $derived(Object.fromEntries(MUSCLES.map((m) => [m.key, RECOVERY_COLORS[state[m.key].status]])));
  const legend = [
    { label: 'Still tired', color: RECOVERY_COLORS.tired },
    { label: 'Recovering', color: RECOVERY_COLORS.recovering },
    { label: 'Ready', color: RECOVERY_COLORS.ready },
  ];

  const when = (date: string) =>
    daysBetween(today, date) === 1 ? 'tomorrow' : dateFromKey(date).toLocaleDateString(undefined, { weekday: 'long' });
  const resting = $derived(
    MUSCLES.filter((m) => state[m.key].readyOn)
      .map((m) => ({ ...m, readyOn: state[m.key].readyOn! }))
      .sort((a, b) => a.readyOn.localeCompare(b.readyOn)),
  );
  const ready = $derived(MUSCLES.filter((m) => !state[m.key].readyOn).map((m) => m.label));

  // Main muscles of today's routine that are still tired. Today passes no routine once training starts, so this only warns beforehand.
  const clash = $derived.by(() => {
    const targets = new Set<Muscle>();
    for (const item of routine?.items ?? []) {
      const link = exercises.find((e) => e.id === item.exerciseId);
      for (const muscle of musclesOf(libraryEntry(link?.libraryId)).primary) targets.add(muscle);
    }
    return MUSCLES.filter((m) => targets.has(m.key) && state[m.key].status === 'tired').map((m) => m.label);
  });
</script>

<section class="card" aria-labelledby="recovery-heading">
  <h2 id="recovery-heading">Muscle recovery</h2>
  {#if clash.length}
    <p class="warn" role="note">
      Today's {routine?.name} works {clash.join(', ')}, still tired from your last session. Go lighter, or swap today on Workout.
    </p>
  {/if}

  <BodyMap
    {colors}
    {legend}
    blank=""
    label="Body map of muscle recovery. Ready and recovering muscles are listed below."
  />

  {#if resting.length === 0}
    <p><strong>Every muscle is rested.</strong> <span class="muted">Nothing trained hard in the last few days.</span></p>
  {:else}
    <ul class="list rest">
      {#each resting as muscle (muscle.key)}
        <li>
          <span class="dot" style:background={RECOVERY_COLORS[state[muscle.key].status]} aria-hidden="true"></span>
          <span>{muscle.label}</span>
          <span class="muted">{state[muscle.key].status === 'tired' ? 'Still tired' : 'Recovering'}, ready {when(muscle.readyOn)}</span>
        </li>
      {/each}
    </ul>
    <p class="small"><strong>Ready to train:</strong> {ready.join(', ')}.</p>
  {/if}
  <p class="muted small">
    A rough guide from your logged sets: a muscle needs about 3 days after 6 or more sets, 2 days after 3 to 5, and
    1 day after fewer. How you feel counts too.
  </p>
</section>

<style>
  .warn {
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
  }

  .rest li {
    display: grid;
    grid-template-columns: 12px auto 1fr;
    align-items: center;
    gap: 8px;
    padding: 6px 0;
  }

  .rest li span:last-child {
    text-align: right;
    font-size: 0.875rem;
  }

  .dot {
    width: 12px;
    height: 12px;
    border-radius: 3px;
  }

  .small {
    font-size: 0.875rem;
  }
</style>
