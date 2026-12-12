<script lang="ts">
  import { dateFromKey } from '../lib/calc/dates';
  import {
    longDate,
    monthWeeks,
    proteinStreak,
    reachedTarget,
    trainingStreak,
  } from '../lib/calc/progress';
  import { longestWeekRest, type Plan } from '../lib/calc/plan';
  import type { HistoryDay, Workout } from '../lib/data/forgeData';

  let {
    history,
    workouts,
    today,
    plan,
  }: { history: HistoryDay[]; workouts: Workout[]; today: string; plan: Plan | null } = $props();

  const MONTHS_BACK = 12;

  const allowedGap = $derived(plan ? longestWeekRest(plan.week) : 1);
  const training = $derived(trainingStreak(workouts.map((w) => w.date), today, allowedGap));
  const protein = $derived(proteinStreak(history, today));
  const byDate = $derived(new Map(history.map((day) => [day.date, day])));
  const trainedOn = $derived(new Map(workouts.map((w) => [w.date, w])));

  const now = $derived(dateFromKey(today));
  let back = $state(0);
  const shownMonth = $derived(new Date(now.getFullYear(), now.getMonth() - back, 1));
  const weeks = $derived(monthWeeks(shownMonth.getFullYear(), shownMonth.getMonth()));
  const monthName = $derived(shownMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));

  let chosen = $state<string | null>(null);
  const selected = $derived(chosen ?? today);

  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

  function describe(date: string): string {
    const parts = [];
    if (trainedOn.has(date)) parts.push('trained');
    const day = byDate.get(date);
    if (day && reachedTarget(day)) parts.push('protein target reached');
    return `${longDate(date)}${parts.length ? `: ${parts.join(', ')}` : ''}`;
  }

  const detail = $derived.by(() => {
    const workout = trainedOn.get(selected);
    const day = byDate.get(selected);
    const sets = workout?.exercises.reduce((sum, e) => sum + e.sets.length, 0) ?? 0;
    const lift = workout
      ? `${workout.label} workout: ${plural(workout.exercises.length, 'exercise')}, ${plural(sets, 'set')}.`
      : 'No workout logged.';
    let food = 'No food logged.';
    if (day && day.eaten > 0) {
      const eaten = Math.round(day.eaten);
      food = day.target
        ? `Protein: ${eaten} of ${day.target} g${reachedTarget(day) ? ', target reached.' : '.'}`
        : `Protein: ${eaten} g.`;
    }
    return { title: longDate(selected), lift, food };
  });

  function showMonth(change: number) {
    back = Math.max(0, Math.min(MONTHS_BACK, back + change));
    chosen = null;
  }
</script>

<section class="card" aria-labelledby="streak-heading">
  <h2 id="streak-heading">Streaks</h2>
  <div class="figures">
    <div>
      <p><span class="figure number">{training.days}</span> <span class="unit">{training.days === 1 ? 'day' : 'days'}</span></p>
      <h3>Training</h3>
      <p class="muted small">
        {plural(training.workouts, 'workout')}. Rest days count while you never miss more than
        {plural(allowedGap, 'day')} in a row.
      </p>
    </div>
    <div>
      <p><span class="figure number">{protein}</span> <span class="unit">{protein === 1 ? 'day' : 'days'}</span></p>
      <h3>Protein</h3>
      <p class="muted small">Days in a row at or above that day's target. Today counts once you reach it.</p>
    </div>
  </div>

  <div class="month">
    <button type="button" aria-label="Previous month" disabled={back >= MONTHS_BACK} onclick={() => showMonth(1)}>&lsaquo;</button>
    <h3 aria-live="polite">{monthName}</h3>
    <button type="button" aria-label="Next month" disabled={back === 0} onclick={() => showMonth(-1)}>&rsaquo;</button>
  </div>

  <div class="calendar">
    <div class="week names" aria-hidden="true">
      {#each ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as name, i (i)}<span>{name}</span>{/each}
    </div>
    {#each weeks as week, w (w)}
      <div class="week">
        {#each week as date, d (d)}
          {#if !date}
            <span></span>
          {:else if date > today}
            <span class="future">{dateFromKey(date).getDate()}</span>
          {:else}
            {@const day = byDate.get(date)}
            <button
              type="button"
              class="cell"
              class:trained={trainedOn.has(date)}
              class:today={date === today}
              aria-label={describe(date)}
              aria-pressed={date === selected}
              onclick={() => (chosen = date)}
            >
              {dateFromKey(date).getDate()}
              {#if day && reachedTarget(day)}<span class="hit" aria-hidden="true"></span>{/if}
            </button>
          {/if}
        {/each}
      </div>
    {/each}
  </div>

  <ul class="legend" aria-hidden="true">
    <li><span class="swatch"></span>Trained</li>
    <li><span class="dot"></span>Protein target reached</li>
  </ul>

  <div class="detail" aria-live="polite">
    <h3>{detail.title}</h3>
    <p>{detail.lift}</p>
    <p>{detail.food}</p>
  </div>
</section>

<style>
  .figures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .figures > div {
    display: grid;
    align-content: start;
    gap: 4px;
  }

  .number {
    font-size: 3.5rem;
  }

  .unit {
    color: var(--muted);
    font-family: 'Barlow Condensed', 'Arial Narrow', sans-serif;
    font-size: 1.5rem;
    font-weight: 600;
  }

  .small {
    font-size: 0.875rem;
  }

  .month {
    display: grid;
    grid-template-columns: 48px 1fr 48px;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    text-align: center;
  }

  .month button {
    padding: 0;
    font-size: 1.5rem;
  }

  /* Wider than the card padding so each day stays a comfortable tap on a phone. */
  .calendar {
    display: grid;
    gap: 3px;
    margin-inline: -12px;
  }

  .week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 3px;
  }

  .names span {
    color: var(--muted);
    font-size: 0.75rem;
    text-align: center;
  }

  .week > span,
  .cell {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 8px;
    font-variant-numeric: tabular-nums;
    font-weight: 400;
  }

  .cell {
    border-color: var(--border);
    background: var(--bg);
  }

  /* Future days have no box, which sets them apart; dimming them would fail contrast. */
  .future {
    color: var(--muted);
  }

  .cell.today {
    font-weight: 700;
    border-color: var(--muted);
  }

  .cell.trained {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }

  .cell[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--text);
  }

  .hit,
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--text);
  }

  .hit {
    position: absolute;
    bottom: 5px;
  }

  .trained .hit {
    background: var(--on-accent);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.875rem;
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    background: var(--accent);
  }

  .detail {
    display: grid;
    gap: 2px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }
</style>
