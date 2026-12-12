<script lang="ts">
  import { shortDate } from '../lib/calc/progress';
  import { summarize } from '../lib/calc/summary';
  import { estimatedMax, formatKg } from '../lib/calc/training';
  import type { ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let { forge, onclose }: { forge: ForgeState; onclose: () => void } = $props();

  const workout = $derived(forge.workout);
  const summary = $derived(
    workout ? summarize(forge.workouts, workout.date, { startedAt: workout.startedAt, finishedAt: workout.finishedAt }) : null,
  );
  const kg = (value: number) => Math.round(value).toLocaleString('en-US');
  const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${kg(Math.abs(value))}`;
  const duration = (minutes: number) =>
    minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : minutes < 1 ? 'Under 1 min' : `${minutes} min`;
</script>

<Sheet title={workout ? `${workout.label} done` : 'Workout summary'} {onclose}>
  {#if !summary}
    <p class="muted">No sets logged today yet.</p>
  {:else}
    <dl class="tiles">
      <div><dt>Time</dt><dd class="figure">{summary.minutes === null ? '–' : duration(summary.minutes)}</dd></div>
      <div><dt>Sets</dt><dd class="figure">{summary.sets}</dd></div>
      <div><dt>Volume, kg</dt><dd class="figure">{kg(summary.volume)}</dd></div>
    </dl>
    {#if summary.minutes === null}
      <p class="muted small">Time shows for workouts started in this version of Forge.</p>
    {/if}

    {#if summary.records > 0}
      <div class="records" role="status">
        <h3>{summary.records === 1 ? 'New record' : `${summary.records} new records`}</h3>
        <ul>
          {#each summary.exercises.filter((e) => e.record) as e (e.exerciseId)}
            <li>
              {e.name}: {e.record === 'kg'
                ? `heaviest weight, ${formatKg(e.heaviest)} kg`
                : `best estimated max, ${Math.round(estimatedMax(e.top))} kg`}
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <h3>Compared with last time</h3>
    <ul class="list lifts">
      {#each summary.exercises as e (e.exerciseId)}
        <li>
          <div class="line">
            <strong>{e.name}</strong>
            <span class="amount">{kg(e.volume)} kg</span>
          </div>
          <p class="muted small">
            {e.sets} {e.sets === 1 ? 'set' : 'sets'}, top set {formatKg(e.top.kg)} kg × {e.top.reps}.
            {#if e.last}
              {shortDate(e.last.date)}: {formatKg(e.last.top.kg)} kg × {e.last.top.reps}, volume {signed(e.volume - e.last.volume)} kg.
            {:else}
              First time logged.
            {/if}
          </p>
        </li>
      {/each}
    </ul>
    <p class="muted small">Volume is kg × reps added up. Log another set and the workout opens again.</p>
  {/if}
  <button type="button" class="primary" onclick={onclose}>Done</button>
</Sheet>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 0;
  }

  .tiles div {
    display: grid;
    gap: 2px;
    padding: 10px 6px;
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
    color: var(--accent);
    font-size: 1.75rem;
    overflow-wrap: anywhere;
  }

  .records {
    padding: 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
  }

  .records ul {
    margin: 6px 0 0;
    padding-left: 20px;
  }

  .lifts li {
    display: grid;
    gap: 2px;
    padding: 8px 0;
  }

  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }

  .line strong {
    overflow-wrap: anywhere;
  }

  .small {
    font-size: 0.875rem;
  }
</style>
