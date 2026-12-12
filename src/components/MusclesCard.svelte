<script lang="ts">
  import { addDays } from '../lib/calc/dates';
  import { lastTrained, MUSCLES, setsPerMuscle, WEEKLY_SETS, type ExerciseLink } from '../lib/calc/muscles';
  import { weekdayIndex } from '../lib/calc/plan';
  import { shortDate } from '../lib/calc/progress';
  import { daysBetween, type WorkoutLike } from '../lib/calc/training';
  import BodyMap, { BINS, binColor } from './BodyMap.svelte';

  let {
    workouts,
    exercises,
    today,
  }: { workouts: readonly WorkoutLike[]; exercises: readonly ExerciseLink[]; today: string } = $props();

  let lastWeek = $state(false);
  const monday = $derived(addDays(today, -weekdayIndex(today) - (lastWeek ? 7 : 0)));
  const sunday = $derived(addDays(monday, 6));
  const sets = $derived(setsPerMuscle(workouts, exercises, monday, sunday));
  const last = $derived(lastTrained(workouts, exercises, true));
  // The bar scale stops at 24 sets so the 10 to 20 guide stays readable.
  const SCALE = 24;
  const width = (value: number) => `${Math.min(100, (value / SCALE) * 100)}%`;
  const fmt = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
  const under = $derived(MUSCLES.filter((m) => sets[m.key] > 0 && sets[m.key] < WEEKLY_SETS.low).map((m) => m.label));
  const inWeek = $derived(workouts.filter((w) => w.date >= monday && w.date <= sunday));
  const totalSets = $derived(inWeek.reduce((sum, w) => sum + w.exercises.reduce((s, e) => s + e.sets.length, 0), 0));
  const worked = $derived(MUSCLES.filter((m) => sets[m.key] > 0).length);
  const none = $derived(MUSCLES.filter((m) => sets[m.key] === 0).map((m) => m.label));
  const colors = $derived(Object.fromEntries(MUSCLES.map((m) => [m.key, binColor(sets[m.key])])));
</script>

<section class="card" aria-labelledby="muscles-heading">
  <h2 id="muscles-heading">Muscles worked</h2>
  <div class="weeks" role="group" aria-label="Week shown">
    <button type="button" aria-pressed={!lastWeek} onclick={() => (lastWeek = false)}>This week</button>
    <button type="button" aria-pressed={lastWeek} onclick={() => (lastWeek = true)}>Last week</button>
  </div>
  <p class="muted small">
    {shortDate(monday)} to {shortDate(sunday)}. A set counts fully for the main muscle and half for helpers.
    Many lifters aim for {WEEKLY_SETS.low} to {WEEKLY_SETS.high} sets per muscle a week.
  </p>

  <dl class="tiles">
    <div><dt>Total sets</dt><dd class="figure">{totalSets}</dd></div>
    <div><dt>Sessions</dt><dd class="figure">{inWeek.length}</dd></div>
    <div><dt>Muscles worked</dt><dd class="figure">{worked}<small> of {MUSCLES.length}</small></dd></div>
  </dl>

  <BodyMap {colors} legend={BINS} label="Body map of sets per muscle. The same numbers are listed below." />

  {#if none.length === MUSCLES.length}
    <p class="muted">No sets logged {lastWeek ? 'last week' : 'this week yet'}.</p>
  {:else}
    {#if under.length}<p class="small">Under {WEEKLY_SETS.low} sets: {under.join(', ')}.</p>{/if}
  {/if}

  <ul class="bars">
    {#each MUSCLES as muscle (muscle.key)}
      {@const value = sets[muscle.key]}
      <li>
        <span class="name">
          {muscle.label}
          <small>{last[muscle.key] ? `Last worked ${daysBetween(last[muscle.key]!, today) === 0 ? 'today' : shortDate(last[muscle.key]!)}` : 'Not worked yet'}</small>
        </span>
        <span class="track" aria-hidden="true">
          <span class="guide"></span>
          {#if value > 0}<span class="fill" style:width={width(value)}></span>{/if}
        </span>
        <span class="value">{fmt(value)}</span>
      </li>
    {/each}
  </ul>
  <p class="muted small key"><span class="guide-key" aria-hidden="true"></span> Shaded band: {WEEKLY_SETS.low} to {WEEKLY_SETS.high} sets</p>
</section>

<style>
  .weeks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .weeks button {
    border-color: var(--border);
    font-weight: 400;
  }

  .weeks button[aria-pressed='true'] {
    border: 2px solid var(--text);
    font-weight: 700;
  }

  .small {
    font-size: 0.875rem;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 0;
  }

  .tiles div {
    display: grid;
    gap: 2px;
    padding: 10px 8px;
    border-radius: var(--radius);
    background: var(--bg);
    text-align: center;
  }

  .tiles dt {
    order: 2;
    color: var(--muted);
    font-size: 0.75rem;
  }

  .tiles dd {
    margin: 0;
    font-size: 2rem;
  }

  .tiles small {
    color: var(--muted);
    font-size: 0.9rem;
  }

  .bars {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .bars li {
    display: grid;
    grid-template-columns: 6.5rem 1fr 2.5rem;
    align-items: center;
    gap: 8px;
  }

  .name {
    display: grid;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.2;
  }

  .name small {
    color: var(--muted);
    font-size: 0.75rem;
    font-weight: 400;
  }

  .track {
    position: relative;
    height: 12px;
    border-radius: 4px;
    background: var(--bg);
  }

  /* 10 to 20 of a 24-set scale. */
  .guide,
  .guide-key {
    background: repeating-linear-gradient(135deg, #3a2d26 0 3px, transparent 3px 6px);
  }

  .guide {
    position: absolute;
    inset: 0 16.67% 0 41.67%;
    border-inline: 1px solid var(--muted);
  }

  .guide-key {
    display: inline-block;
    width: 18px;
    height: 10px;
    vertical-align: middle;
    border-inline: 1px solid var(--muted);
  }

  .fill {
    position: absolute;
    inset: 2px auto 2px 0;
    border-radius: 0 4px 4px 0;
    background: var(--accent);
  }

  .value {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .key {
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
