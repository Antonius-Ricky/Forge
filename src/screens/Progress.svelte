<script lang="ts">
  import MeasurementSheet from '../components/MeasurementSheet.svelte';
  import MusclesCard from '../components/MusclesCard.svelte';
  import PhotosCard from '../components/PhotosCard.svelte';
  import StreakCard from '../components/StreakCard.svelte';
  import TrendChart from '../components/TrendChart.svelte';
  import { addDays } from '../lib/calc/dates';
  import {
    exerciseRecords,
    MEASUREMENTS,
    rollingAverage,
    weeklyVolume,
    sessionBests,
    shortDate,
    type MeasurementKey,
    type Point,
  } from '../lib/calc/progress';
  import { bestsFor, formatKg } from '../lib/calc/training';
  import type { ForgeData, ForgeState, HistoryDay } from '../lib/data/forgeData';

  let { data, forge, onsettings }: { data: ForgeData; forge: ForgeState; onsettings: () => void } = $props();

  const RANGES = [
    { days: 30, label: '30 days' },
    { days: 90, label: '90 days' },
    { days: 365, label: '1 year' },
  ] as const;

  $effect(() => data.watchHistory());

  let range = $state<number>(30);
  let weightList = $state(false);
  let liftList = $state(false);
  let recordList = $state(false);
  let measuring = $state(false);
  let chosenExercise = $state<string | null>(null);
  let chosenMeasurement = $state<MeasurementKey | null>(null);

  const today = $derived(forge.today);
  const from = $derived(addDays(today, 1 - range));
  const rangeLabel = $derived(RANGES.find((r) => r.days === range)?.label ?? '');
  const history = $derived<HistoryDay[]>(forge.history ?? []);

  const signed = (value: number, unit: string) => {
    const rounded = Math.round(value * 10) / 10;
    if (rounded === 0) return `no change`;
    return `${rounded > 0 ? '+' : '−'}${formatKg(Math.abs(rounded))} ${unit}`;
  };

  // Body weight
  const weighIns = $derived<Point[]>(
    history.flatMap((day) => (day.bodyWeightKg === null ? [] : [{ date: day.date, value: day.bodyWeightKg }])),
  );
  const averages = $derived(rollingAverage(weighIns));
  const weightOn = $derived(new Map(weighIns.map((p) => [p.date, p.value])));
  const latest = $derived(weighIns.at(-1) ?? null);
  const inRange = $derived(weighIns.filter((p) => p.date >= from));
  const averagesInRange = $derived(averages.filter((p) => p.date >= from));
  const weightChange = $derived(
    averagesInRange.length > 1
      ? averagesInRange.at(-1)!.value - averagesInRange[0].value
      : null,
  );

  // Lifts
  const trained = $derived.by(() => {
    const names = new Map<string, string>();
    for (const workout of forge.workouts) {
      for (const entry of workout.exercises) names.set(entry.exerciseId, entry.name);
    }
    for (const exercise of forge.exercises) if (names.has(exercise.id)) names.set(exercise.id, exercise.name);
    return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  });
  const lastTrained = $derived(forge.workouts.at(-1)?.exercises[0]?.exerciseId ?? null);
  const exerciseId = $derived(
    chosenExercise && trained.some((e) => e.id === chosenExercise) ? chosenExercise : (lastTrained ?? trained[0]?.id ?? null),
  );
  const sessions = $derived(exerciseId ? sessionBests(forge.workouts, exerciseId) : []);
  const sessionsInRange = $derived(sessions.filter((s) => s.date >= from));
  const bests = $derived(exerciseId ? bestsFor(forge.workouts, exerciseId) : null);
  const heaviestOn = $derived(
    bests && exerciseId
      ? forge.workouts.find((w) => w.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.kg === bests.kg)))?.date
      : undefined,
  );
  // Volume: whole weeks covering the chosen range.
  const weeks = $derived(Math.ceil(range / 7));
  const volume = $derived(weeklyVolume(forge.workouts, today, weeks));
  const volumeFrom = $derived(volume[0]?.date ?? from);
  const recentAverage = $derived.by(() => {
    const done = volume.slice(-5, -1);
    return done.length ? Math.round(done.reduce((sum, p) => sum + p.value, 0) / done.length) : 0;
  });
  const records = $derived(exerciseRecords(forge.workouts));
  const exerciseName = (id: string) =>
    forge.exercises.find((e) => e.id === id)?.name ??
    forge.workouts.flatMap((w) => w.exercises).find((e) => e.exerciseId === id)?.name ??
    'Exercise';
  const kgText = (kg: number) => `${kg.toLocaleString()}\u00a0kg`;

  const bestSession = $derived(
    sessions.length ? sessions.reduce((a, b) => (b.estimatedMax > a.estimatedMax ? b : a)) : null,
  );

  // Measurements
  const measured = $derived(
    MEASUREMENTS.map(({ key, label }) => ({
      key,
      label,
      points: history.flatMap((day) => {
        const cm = day.measurements[key];
        return cm === undefined ? [] : [{ date: day.date, value: cm }];
      }),
    })).filter((m) => m.points.length > 0),
  );
  const measurement = $derived(
    measured.find((m) => m.key === chosenMeasurement) ?? measured.find((m) => m.key === 'waist') ?? measured[0] ?? null,
  );
  const measurementInRange = $derived(measurement ? measurement.points.filter((p) => p.date >= from) : []);
  const todayMeasurements = $derived(forge.day.measurements);
</script>

{#if forge.history === null}
  <p role="status">Loading your history</p>
{:else}
  <StreakCard {history} workouts={forge.workouts} {today} plan={forge.plan} />

  <MusclesCard workouts={forge.workouts} exercises={forge.exercises} {today} />

  <div class="ranges" role="group" aria-label="Time shown in the charts below">
    <span class="muted">Charts show</span>
    {#each RANGES as r (r.days)}
      <button type="button" aria-pressed={range === r.days} onclick={() => (range = r.days)}>{r.label}</button>
    {/each}
  </div>

  <section class="card" aria-labelledby="weight-heading">
    <h2 id="weight-heading">Body weight</h2>
    {#if !latest}
      <p class="muted">No weigh-ins yet. Add your weight in Settings, or with the Add button, to start the trend.</p>
      <button type="button" onclick={onsettings}>Open Settings</button>
    {:else}
      <div class="lead">
        <p><span class="figure number">{formatKg(latest.value)}</span> <span class="unit">kg</span></p>
        <p class="muted">
          Last weigh-in {shortDate(latest.date)}.
          {#if weightChange !== null}7-day average: {signed(weightChange, 'kg')} in {rangeLabel}.{/if}
        </p>
      </div>
      {#if inRange.length === 0}
        <p class="muted">No weigh-ins in the last {rangeLabel}. Pick a longer time above.</p>
      {:else}
        <TrendChart
          label="Body weight, last {rangeLabel}"
          unit="kg"
          {from}
          to={today}
          series={[
            { label: 'Weigh-in', points: inRange, mark: 'dots' },
            { label: '7-day average', points: averagesInRange, mark: 'line' },
          ]}
        />
        <button type="button" class="link" aria-expanded={weightList} onclick={() => (weightList = !weightList)}>
          {weightList ? 'Hide the list' : 'Show as a list'}
        </button>
        {#if weightList}
          <table>
            <caption class="sr-only">Weigh-ins, last {rangeLabel}, newest first</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Weight</th><th scope="col">7-day average</th></tr></thead>
            <tbody>
              {#each [...inRange].reverse() as point (point.date)}
                <tr>
                  <td>{shortDate(point.date)}</td>
                  <td>{formatKg(point.value)}&nbsp;kg</td>
                  <td>{formatKg(averages.find((a) => a.date === point.date)?.value ?? point.value)}&nbsp;kg</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      {/if}
    {/if}
  </section>

  <section class="card" aria-labelledby="lifts-heading">
    <h2 id="lifts-heading">Lifts</h2>
    {#if trained.length === 0 || !exerciseId}
      <p class="muted">No sets logged yet. Your lifts show here after your first workout.</p>
    {:else}
      <div class="field">
        <label for="lift-exercise">Exercise</label>
        <select id="lift-exercise" value={exerciseId} onchange={(e) => (chosenExercise = e.currentTarget.value)}>
          {#each trained as exercise (exercise.id)}
            <option value={exercise.id}>{exercise.name}</option>
          {/each}
        </select>
      </div>
      {#if bests}
        <dl class="records">
          <div>
            <dt>Heaviest set</dt>
            <dd><span class="figure">{formatKg(bests.kg)}&nbsp;kg</span>{#if heaviestOn}<small>{shortDate(heaviestOn)}</small>{/if}</dd>
          </div>
          {#if bestSession}
            <div>
              <dt>Best estimated max</dt>
              <dd>
                <span class="figure">{formatKg(bestSession.estimatedMax)}&nbsp;kg</span>
                <small>{formatKg(bestSession.kg)}&nbsp;kg × {bestSession.reps}, {shortDate(bestSession.date)}</small>
              </dd>
            </div>
          {/if}
        </dl>
      {/if}
      {#if sessionsInRange.length === 0}
        <p class="muted">
          No sessions in the last {rangeLabel}.
          {#if sessions.length}Last one: {shortDate(sessions.at(-1)!.date)}.{/if}
        </p>
      {:else}
        <p class="muted small">Best estimated one-rep max from each session, worked out from weight and reps.</p>
        <TrendChart
          label="Best estimated max per session, last {rangeLabel}"
          unit="kg"
          {from}
          to={today}
          series={[
            {
              label: 'Best estimated max',
              points: sessionsInRange.map((s) => ({ date: s.date, value: s.estimatedMax })),
              mark: 'line',
              markers: true,
            },
          ]}
        />
        <button type="button" class="link" aria-expanded={liftList} onclick={() => (liftList = !liftList)}>
          {liftList ? 'Hide the list' : 'Show as a list'}
        </button>
        {#if liftList}
          <table>
            <caption class="sr-only">Sessions, last {rangeLabel}, newest first</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Best set</th><th scope="col">Est. max</th></tr></thead>
            <tbody>
              {#each [...sessionsInRange].reverse() as s (s.date)}
                <tr>
                  <td>{shortDate(s.date)}</td>
                  <td>{formatKg(s.kg)}&nbsp;kg × {s.reps}</td>
                  <td>{formatKg(s.estimatedMax)}&nbsp;kg</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      {/if}
    {/if}
      {#if records.length}
      <button type="button" class="link" aria-expanded={recordList} onclick={() => (recordList = !recordList)}>
        {recordList ? 'Hide personal records' : `All personal records (${records.length})`}
      </button>
      {#if recordList}
        <ul class="list records-list">
          {#each records as record (record.exerciseId)}
            <li class="record">
              <span class="name">{exerciseName(record.exerciseId)}<small>Newest record {shortDate(record.latest)}</small></span>
              <span class="amount">
                <strong>{formatKg(record.heaviest.kg)}&nbsp;kg × {record.heaviest.reps}</strong>
                <small>Est. max {formatKg(record.bestMax.value)}&nbsp;kg</small>
              </span>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section class="card" aria-labelledby="volume-heading">
    <h2 id="volume-heading">Weekly volume</h2>
    {#if volume.every((week) => week.value === 0)}
      <p class="muted">No sets in the last {rangeLabel}. Volume is the weight you move each week: kg × reps, added up.</p>
    {:else}
      <div class="lead">
        <p><span class="figure number">{(volume.at(-1)?.value ?? 0).toLocaleString()}</span> <span class="unit">kg this week</span></p>
        <p class="muted">
          Weight × reps over every set, Monday to Sunday.
          {#if recentAverage > 0}The 4 weeks before averaged {kgText(recentAverage)}.{/if}
        </p>
      </div>
      <TrendChart
        label="Weekly volume, last {rangeLabel}"
        unit="kg"
        from={volumeFrom}
        to={today}
        series={[{ label: 'Weekly volume', points: volume, mark: 'line', markers: true }]}
      />
    {/if}
  </section>

  <section class="card" aria-labelledby="measure-heading">
    <h2 id="measure-heading">Measurements</h2>
    {#if measured.length === 0}
      <p class="muted">No measurements yet. Measure every few weeks, at the same time of day, to see the change.</p>
    {:else}
      <ul class="list">
        {#each measured as m (m.key)}
          {@const last = m.points.at(-1)!}
          <li class="row">
            <span>{m.label}<small>{shortDate(last.date)}</small></span>
            <span class="amount">
              <strong>{formatKg(last.value)}&nbsp;cm</strong>
              {#if m.points.length > 1}<small>{signed(last.value - m.points[0].value, 'cm')} since {shortDate(m.points[0].date)}</small>{/if}
            </span>
          </li>
        {/each}
      </ul>
      {#if measurement}
        <div class="field">
          <label for="measure-chart">Chart</label>
          <select id="measure-chart" value={measurement.key} onchange={(e) => (chosenMeasurement = e.currentTarget.value as MeasurementKey)}>
            {#each measured as m (m.key)}
              <option value={m.key}>{m.label}</option>
            {/each}
          </select>
        </div>
        {#if measurementInRange.length === 0}
          <p class="muted">No {measurement.label.toLowerCase()} measurements in the last {rangeLabel}.</p>
        {:else}
          <TrendChart
            label="{measurement.label}, last {rangeLabel}"
            unit="cm"
            {from}
            to={today}
            series={[{ label: measurement.label, points: measurementInRange, mark: 'line', markers: true }]}
          />
        {/if}
      {/if}
    {/if}
    <button type="button" onclick={() => (measuring = true)}>
      {Object.keys(todayMeasurements).length ? "Edit today's measurements" : 'Log measurements'}
    </button>
  </section>
{/if}

{#if forge.history !== null}
  <PhotosCard {today} weights={weightOn} />
{/if}

{#if measuring}
  <MeasurementSheet {data} today={todayMeasurements} onclose={() => (measuring = false)} />
{/if}

<style>
  .ranges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .ranges span {
    margin-right: 4px;
  }

  .ranges button {
    padding: 0 14px;
    border-color: var(--border);
    font-weight: 400;
  }

  .ranges button[aria-pressed='true'] {
    border: 2px solid var(--text);
    font-weight: 700;
  }

  .lead {
    display: grid;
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

  .records {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin: 0;
  }

  .records dt {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .records dd {
    display: grid;
    margin: 0;
  }

  .records .figure {
    font-size: 2rem;
  }

  .records small,
  .amount small {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .amount {
    display: grid;
    justify-items: end;
    text-align: right;
  }

  .amount strong {
    color: var(--text);
  }

  .row:hover {
    background: none;
  }

  .link {
    justify-self: start;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .record {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 4px;
  }

  .record .name {
    display: grid;
    min-width: 0;
  }

  .record small {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .link:hover {
    text-decoration-thickness: 2px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 8px 4px;
    border-bottom: 1px solid var(--border);
    text-align: left;
  }

  th {
    color: var(--muted);
    font-size: 0.875rem;
    font-weight: 600;
  }

  th:not(:first-child),
  td:not(:first-child) {
    text-align: right;
  }
</style>
