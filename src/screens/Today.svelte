<script lang="ts">
  import Anvil from '../components/Anvil.svelte';
  import RecoveryCard from '../components/RecoveryCard.svelte';
  import WeekStrip from '../components/WeekStrip.svelte';
  import { addDays } from '../lib/calc/dates';
  import { exerciseImage, libraryEntry } from '../lib/calc/muscles';
  import { formatKcal, formatMg, SODIUM, sodiumDay } from '../lib/calc/nutrition';
  import { formatTarget, routineOn } from '../lib/calc/plan';
  import { reachedTarget, weekSoFar, weightChange } from '../lib/calc/progress';
  import { oneDecimal } from '../lib/calc/protein';
  import { amountLabel, freshness, PLACES, sortStock, useByLabel } from '../lib/calc/stock';
  import { durationMinutes } from '../lib/calc/summary';
  import { WATER } from '../lib/backup/backup';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';

  let {
    data,
    forge,
    animate,
    onlogfood,
    onopenworkout,
    onopenstock,
  }: {
    data: ForgeData;
    forge: ForgeState;
    animate: boolean;
    onlogfood: () => void;
    onopenworkout: () => void;
    onopenstock: () => void;
  } = $props();

  const routine = $derived(forge.routine);
  const tomorrow = $derived(forge.plan ? routineOn(forge.plan, addDays(forge.today, 1)) : null);
  const planned = $derived((routine?.items.length ?? 0) + forge.extras.length);
  const logged = $derived(forge.workout?.exercises.length ?? 0);
  const totalSets = $derived(routine?.items.reduce((sum, item) => sum + item.sets, 0) ?? 0);
  // Up to three exercise photos for the workout card.
  const faces = $derived(
    (routine?.items ?? [])
      .map((item) => libraryEntry(forge.exercises.find((e) => e.id === item.exerciseId)?.libraryId))
      .filter((entry) => entry !== null)
      .slice(0, 3),
  );
  const firstItems = $derived(
    (routine?.items ?? []).slice(0, 3).map((item) => `${forge.exercises.find((e) => e.id === item.exerciseId)?.name ?? 'Exercise'} ${formatTarget(item)}`),
  );
  const waterGoal = $derived(forge.profile?.waterGoal ?? WATER.goalDefault);
  const water = $derived(forge.day.water);

  const finished = $derived.by(() => {
    const w = forge.workout;
    if (!w?.finishedAt) return null;
    const sets = w.exercises.reduce((sum, e) => sum + e.sets.length, 0);
    const volume = w.exercises.reduce((sum, e) => sum + e.sets.reduce((t, set) => t + set.kg * set.reps, 0), 0);
    return { minutes: durationMinutes(w.startedAt, w.finishedAt), sets, volume };
  });

  // Past days feed the week's protein and weight numbers; the listener is shared with Progress.
  $effect(() => data.watchHistory());

  const useSoon = $derived(sortStock(forge.stock.filter((s) => ['past', 'soon'].includes(freshness(s, forge.today)))));

  const t = $derived(forge.totals);
  const calorieGoal = $derived(forge.profile?.calorieGoal ?? null);
  const salt = $derived(sodiumDay(t.sodium));
  const kcalFilled = $derived(calorieGoal ? Math.min(100, (t.kcal / calorieGoal) * 100) : 0);
  const kcalAverage = $derived.by(() => {
    const days = (forge.history ?? []).filter((d) => d.date >= addDays(forge.today, -7) && d.date < forge.today && d.kcal > 0);
    return days.length >= 3 ? days.reduce((sum, d) => sum + d.kcal, 0) / days.length : null;
  });

  const week = $derived(weekSoFar(forge.workouts, forge.today));
  const plannedDays = $derived(forge.plan?.week.filter((day) => day !== null).length ?? 0);
  const volumeChange = $derived(week.lastVolume > 0 ? Math.round(((week.volume - week.lastVolume) / week.lastVolume) * 100) : null);
  const proteinDays = $derived.by(() => {
    const past = (forge.history ?? []).filter((d) => d.date >= week.monday && d.date < forge.today && reachedTarget(d)).length;
    return past + (forge.target !== null && forge.eaten >= forge.target ? 1 : 0);
  });
  const daysSoFar = $derived(Math.round((Date.parse(forge.today) - Date.parse(week.monday)) / 86_400_000) + 1);
  const weights = $derived(
    (forge.history ?? []).flatMap((d) => (d.bodyWeightKg === null ? [] : [{ date: d.date, value: d.bodyWeightKg }])),
  );
  const weightTrend = $derived(weightChange(weights, forge.today));
  const signed = (value: number, unit: string) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value)}${unit}`;

  const filled = $derived(forge.target ? Math.min(100, (forge.eaten / forge.target) * 100) : 0);
  const status = $derived.by(() => {
    if (forge.remaining === null) return '';
    if (forge.remaining > 0) return `${Math.ceil(forge.remaining)}\u00a0g to go`;
    const over = Math.round(-forge.remaining);
    return over > 0 ? `Target reached, ${over}\u00a0g over` : 'Target reached';
  });
</script>

<WeekStrip today={forge.today} plan={forge.plan} workouts={forge.workouts} />

<section class="card hero" aria-labelledby="workout-heading">
  {#if !routine}
    <div class="rest">
      <div>
        <p class="muted">Today's workout</p>
        <h2 id="workout-heading" class="figure title">Rest day</h2>
        <p class="muted">Next up: {tomorrow ? `${tomorrow.name} tomorrow` : 'rest again tomorrow'}.</p>
      </div>
      <Anvil width={104} live={animate} />
    </div>
    <button type="button" onclick={onopenworkout}>See the plan</button>
  {:else}
    <div class="top">
      <div class="words">
        <p class="muted">Today's workout</p>
        <h2 id="workout-heading" class="figure title">{routine.name}</h2>
        {#if finished}
          <p class="muted">
            Done{finished.minutes ? ` in ${finished.minutes} min` : ''}: {finished.sets} sets, {Math.round(finished.volume).toLocaleString('en-US')} kg lifted.
          </p>
        {:else}
          <p class="muted">{routine.items.length} exercises, {totalSets} sets. {logged} of {planned} logged.</p>
        {/if}
      </div>
      {#if faces.length}
        <div class="faces" aria-hidden="true">
          {#each faces as entry (entry.id)}<img src={exerciseImage(entry.id, 0)} width="850" height="567" alt="" />{/each}
        </div>
      {/if}
    </div>
    {#if firstItems.length}<p class="list-line">{firstItems.join(' · ')}{routine.items.length > 3 ? ' · …' : ''}</p>{/if}
    <button type="button" class:primary={!finished} onclick={onopenworkout}>
      {finished ? 'See the workout' : logged > 0 ? 'Continue workout' : 'Start workout'}
    </button>
  {/if}
</section>

<section class="card protein" aria-labelledby="protein-heading">
  <h2 id="protein-heading">Protein</h2>
  {#if forge.target === null}
    <p><span class="figure big">{oneDecimal(forge.eaten)}</span> <span class="unit">g eaten</span></p>
    <p class="muted">Add your body weight in Settings to get a daily target.</p>
  {:else}
    <p>
      <span class="figure big">{Math.round(forge.eaten)}</span>
      <span class="unit">of {forge.target} g</span>
    </p>
    <svg class="bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="6" rx="3" class="track" />
      {#if filled > 0}
        <rect width={filled} height="6" rx="3" class="fill" />
      {/if}
    </svg>
    <p class="status">{status}</p>
  {/if}

  <dl class="macros">
    <div>
      <dt>Calories</dt>
      <dd><span class="figure">{formatKcal(t.kcal)}</span>{calorieGoal ? ` of ${formatKcal(calorieGoal)}` : ' kcal'}</dd>
    </div>
    <div><dt>Carbs</dt><dd><span class="figure">{Math.round(t.carbs)}</span> g</dd></div>
    <div><dt>Fat</dt><dd><span class="figure">{Math.round(t.fat)}</span> g</dd></div>
    <div class:hot={salt !== 'ok'}>
      <dt>Sodium (natrium)</dt>
      <dd><span class="figure">{Math.round(t.sodium).toLocaleString('en-US')}</span> of {SODIUM.dailyMax.toLocaleString('en-US')} mg</dd>
    </div>
  </dl>
  {#if salt === 'over'}
    <p class="warn" role="note">
      <strong>Sodium is over the daily limit:</strong> {formatMg(t.sodium)} today, above {formatMg(SODIUM.dailyMax)} (5 g salt). Go easy
      on salty food, sauces and instant noodles for the rest of the day.
    </p>
  {:else if salt === 'near'}
    <p class="warn soft" role="note">
      Sodium is close to the daily limit: {formatMg(t.sodium)} of {formatMg(SODIUM.dailyMax)}. {formatMg(SODIUM.dailyMax - t.sodium)} left
      today.
    </p>
  {/if}
  {#if calorieGoal}
    <svg class="bar thin" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="6" rx="3" class="track" />
      {#if kcalFilled > 0}<rect width={kcalFilled} height="6" rx="3" class="fill soft" />{/if}
    </svg>
  {/if}
  {#if t.missing > 0}
    <p class="muted small">
      {t.missing === 1 ? '1 food today has' : `${t.missing} foods today have`} no calorie value, so calories, carbs and fat
      are lower than eaten. Edit the food on Food to add them.
    </p>
  {/if}
  {#if t.missingSodium > 0 && forge.day.entries.length > 0}
    <p class="muted small">
      Sodium counts only foods with a sodium value: {t.missingSodium === 1 ? '1 food today has' : `${t.missingSodium} foods today have`}
      none.
    </p>
  {/if}
  {#if kcalAverage !== null}<p class="muted small">Last 7 days: {formatKcal(kcalAverage)} kcal a day on average.</p>{/if}
  <button type="button" class="primary" onclick={onlogfood}>Log food</button>
</section>

{#if useSoon.length}
  <section class="card" aria-labelledby="soon-heading">
    <h2 id="soon-heading">Use soon</h2>
    <ul class="list soon">
      {#each useSoon.slice(0, 4) as item (item.id)}
        <li>
          {#if item.photo}<img src={item.photo} alt="" width="44" height="44" />{/if}
          <span>
            <strong>{item.name}</strong>
            <small class:past={freshness(item, forge.today) === 'past'}>
              {amountLabel(item.amount, item.unit)} in the {PLACES.find((p) => p.key === item.place)!.label.toLowerCase()},
              {useByLabel(item.useBy!, forge.today)}
            </small>
          </span>
        </li>
      {/each}
    </ul>
    {#if useSoon.length > 4}<p class="muted small">And {useSoon.length - 4} more.</p>{/if}
    <button type="button" onclick={onopenstock}>Open my stock</button>
  </section>
{/if}

<RecoveryCard workouts={forge.workouts} exercises={forge.exercises} today={forge.today} routine={forge.workout ? null : routine} />

<section class="card" aria-labelledby="week-heading">
  <h2 id="week-heading">This week</h2>
  <dl class="stats">
    <div>
      <dt>Workouts</dt>
      <dd>
        <span class="figure">{week.sessions}</span> done
        {#if plannedDays}<small>{plannedDays} planned this week</small>{/if}
      </dd>
    </div>
    <div>
      <dt>Volume, kg</dt>
      <dd>
        <span class="figure">{week.volume.toLocaleString('en-US')}</span>
        <small>{volumeChange === null ? 'Nothing to compare yet' : `${signed(volumeChange, '%')} vs last week by now`}</small>
      </dd>
    </div>
    <div>
      <dt>Protein target hit</dt>
      <dd><span class="figure">{proteinDays}</span> of {daysSoFar} {daysSoFar === 1 ? 'day' : 'days'}</dd>
    </div>
    <div>
      <dt>Body weight</dt>
      <dd>
        {#if weightTrend}
          <span class="figure">{weightTrend.average}</span> kg
          <small>{signed(weightTrend.change, ' kg')} vs the week before</small>
        {:else if forge.profile?.weightKg}
          <span class="figure">{forge.profile.weightKg}</span> kg
          <small>Weigh in on 2 weeks to see a trend</small>
        {:else}
          <small>Add it in Settings</small>
        {/if}
      </dd>
    </div>
  </dl>
</section>


<section class="card" aria-labelledby="habits-heading">
  <h2 id="habits-heading">Water and creatine</h2>
  <p>
    <span class="figure day">{water}</span>
    <span class="unit">of {waterGoal} glasses</span>
  </p>
  <p class="muted">
    {water * WATER.glassMl} ml so far{water >= waterGoal ? '. Goal reached.' : '.'}
  </p>
  <div class="water">
    <button type="button" aria-label="Remove a glass" disabled={water === 0} onclick={() => data.setWater(water - 1)}>&minus;</button>
    <button type="button" disabled={water >= WATER.max} onclick={() => data.setWater(water + 1)}>Add a glass</button>
  </div>
  {#if forge.day.creatine}
    <div class="creatine">
      <p>Creatine taken today.</p>
      <button type="button" onclick={() => data.setCreatine(false)}>Undo</button>
    </div>
  {:else}
    <button type="button" onclick={() => data.setCreatine(true)}>Mark creatine taken</button>
  {/if}
</section>


<style>
  .hero .title {
    color: var(--accent);
    font-size: clamp(2.5rem, 12vw, 3.25rem);
    overflow-wrap: anywhere;
  }

  .top,
  .rest {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 12px;
  }

  .words {
    min-width: 0;
  }

  /* Overlapping round exercise photos, like a stack of plates. */
  .faces {
    display: flex;
    flex-direction: column;
  }

  .faces img {
    width: 56px;
    height: 56px;
    object-fit: cover;
    border: 3px solid var(--card);
    border-radius: 50%;
    background: #fff;
  }

  .faces img + img {
    margin-top: -18px;
  }

  .list-line {
    font-size: 0.9375rem;
  }

  .big {
    color: var(--accent);
    font-size: clamp(4.5rem, 24vw, 6rem);
  }

  .unit {
    color: var(--muted);
    font-family: 'Barlow Condensed', 'Arial Narrow', sans-serif;
    font-size: 1.75rem;
    font-weight: 600;
  }

  .day {
    font-size: 2.25rem;
  }

  .water {
    display: grid;
    grid-template-columns: 56px 1fr;
    gap: 12px;
  }

  .water button:first-child {
    padding: 0;
    font-size: 1.5rem;
  }

  .creatine {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .creatine p {
    font-weight: 600;
  }

  .bar {
    width: 100%;
    height: 10px;
  }

  .track {
    fill: var(--border);
  }

  .fill {
    fill: var(--accent);
  }

  .status {
    font-weight: 600;
  }

  .soon li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
  }

  .soon img {
    width: 44px;
    height: 44px;
    flex: none;
    border-radius: 8px;
    object-fit: cover;
  }

  .soon span {
    display: grid;
    min-width: 0;
  }

  .soon strong {
    overflow-wrap: anywhere;
  }

  .soon small {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .soon small.past {
    color: var(--accent);
    font-weight: 600;
  }

  .bar.thin {
    height: 6px;
  }

  .fill.soft {
    fill: #c25e14;
  }

  .small {
    font-size: 0.875rem;
  }

  .macros,
  .stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }

  .macros .hot {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .warn {
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
  }

  .warn.soft {
    border-color: var(--border);
    background: var(--bg);
  }

  .macros div,
  .stats div {
    display: grid;
    align-content: start;
    gap: 2px;
    padding: 10px;
    border-radius: var(--radius);
    background: var(--bg);
  }

  dt {
    color: var(--muted);
    font-size: 0.8125rem;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  dd .figure {
    font-size: 1.75rem;
  }

  dd small {
    display: block;
    color: var(--muted);
    font-size: 0.8125rem;
  }
</style>
