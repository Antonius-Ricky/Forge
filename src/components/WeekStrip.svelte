<script lang="ts">
  import { addDays, dateFromKey } from '../lib/calc/dates';
  import { routineOn, WEEKDAYS, weekdayIndex, type Plan } from '../lib/calc/plan';
  import type { Workout } from '../lib/data/forgeData';

  let { today, plan, workouts }: { today: string; plan: Plan | null; workouts: Workout[] } = $props();

  const monday = $derived(addDays(today, -weekdayIndex(today)));
  const days = $derived(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  let chosen = $state<string | null>(null);
  const selected = $derived(chosen && days.includes(chosen) ? chosen : today);

  const workoutOn = (date: string) => workouts.find((w) => w.date === date) ?? null;
  // Past days use the weekly plan as it is now; a swap only ever applies to today.
  const plannedOn = (date: string) => (plan ? routineOn(plan, date) : null);

  const detail = $derived.by(() => {
    const workout = workoutOn(selected);
    const planned = plannedOn(selected);
    const when = selected === today ? 'Today' : WEEKDAYS[weekdayIndex(selected)];
    if (workout) {
      const sets = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0);
      return `${when}: trained ${workout.label}, ${sets} ${sets === 1 ? 'set' : 'sets'}.`;
    }
    if (selected > today) return `${when}: ${planned ? `${planned.name} planned` : 'rest'}.`;
    if (selected === today) return `Today: ${planned ? `${planned.name}, not started yet` : 'rest'}.`;
    return `${when}: ${planned ? `${planned.name} was planned, nothing logged` : 'rest'}.`;
  });

  function label(date: string) {
    const parts = [dateFromKey(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })];
    if (workoutOn(date)) parts.push('trained');
    else if (plannedOn(date)) parts.push(`${plannedOn(date)!.name} planned`);
    return parts.join(', ');
  }
</script>

<section class="strip" aria-label="This week">
  <div class="days">
    {#each days as date (date)}
      <button
        type="button"
        class="day"
        class:today={date === today}
        class:rest={!plannedOn(date) && !workoutOn(date)}
        aria-pressed={date === selected}
        aria-label={label(date)}
        onclick={() => (chosen = date)}
      >
        <span class="name">{WEEKDAYS[weekdayIndex(date)].slice(0, 3)}</span>
        <span class="num">{dateFromKey(date).getDate()}</span>
        <span class="mark" class:done={!!workoutOn(date)} aria-hidden="true"></span>
      </button>
    {/each}
  </div>
  <p class="detail" aria-live="polite">{detail}</p>
</section>

<style>
  .strip {
    display: grid;
    gap: 10px;
  }

  .days {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
  }

  .day {
    display: grid;
    min-width: 0;
    min-height: 64px;
    place-content: center;
    justify-items: center;
    gap: 2px;
    padding: 6px 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--card);
    font-weight: 400;
  }

  .name {
    color: var(--muted);
    font-size: 0.75rem;
  }

  .num {
    font-family: 'Barlow Condensed', 'Arial Narrow', sans-serif;
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1;
  }

  .rest .num {
    color: var(--muted);
  }

  /* Today is the one filled day. */
  .today {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }

  .today .name,
  .today.rest .num {
    color: var(--on-accent);
  }

  .day[aria-pressed='true']:not(.today) {
    border: 2px solid var(--text);
  }

  .mark {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  .mark.done {
    background: var(--accent);
  }

  .today .mark.done {
    background: var(--on-accent);
  }

  .detail {
    color: var(--muted);
    font-size: 0.9375rem;
  }
</style>
