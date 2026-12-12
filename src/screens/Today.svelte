<script lang="ts">
  import Anvil from '../components/Anvil.svelte';
  import WeekStrip from '../components/WeekStrip.svelte';
  import { addDays } from '../lib/calc/dates';
  import { exerciseImage, libraryEntry } from '../lib/calc/muscles';
  import { formatTarget, routineOn } from '../lib/calc/plan';
  import { oneDecimal } from '../lib/calc/protein';
  import { LIMITS, readNumber } from '../lib/calc/validate';
  import { WATER } from '../lib/backup/backup';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';

  let {
    data,
    forge,
    animate,
    onlogfood,
    onopenworkout,
  }: { data: ForgeData; forge: ForgeState; animate: boolean; onlogfood: () => void; onopenworkout: () => void } =
    $props();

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

  let weightText = $state('');
  let tried = $state(false);
  const weight = $derived(readNumber(weightText, LIMITS.weightKg));
  const showError = $derived(tried && weight === null);

  const filled = $derived(forge.target ? Math.min(100, (forge.eaten / forge.target) * 100) : 0);
  const status = $derived.by(() => {
    if (forge.remaining === null) return '';
    if (forge.remaining > 0) return `${Math.ceil(forge.remaining)}\u00a0g to go`;
    const over = Math.round(-forge.remaining);
    return over > 0 ? `Target reached, ${over}\u00a0g over` : 'Target reached';
  });
  const weightNote = $derived.by(() => {
    if (forge.day.bodyWeightKg) return `${forge.day.bodyWeightKg} kg logged today.`;
    if (forge.profile?.weightKg) return `Last logged: ${forge.profile.weightKg} kg.`;
    return 'Not logged yet. Your protein target is based on it.';
  });

  function saveWeight(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (weight === null) return;
    data.setWeight(weight);
    weightText = '';
    tried = false;
  }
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
        <p class="muted">{routine.items.length} exercises, {totalSets} sets. {logged} of {planned} logged.</p>
      </div>
      {#if faces.length}
        <div class="faces" aria-hidden="true">
          {#each faces as entry (entry.id)}<img src={exerciseImage(entry.id, 0)} width="850" height="567" alt="" />{/each}
        </div>
      {/if}
    </div>
    {#if firstItems.length}<p class="list-line">{firstItems.join(' · ')}{routine.items.length > 3 ? ' · …' : ''}</p>{/if}
    <button type="button" class="primary" onclick={onopenworkout}>{logged > 0 ? 'Continue workout' : 'Start workout'}</button>
  {/if}
</section>

<section class="card protein" aria-labelledby="protein-heading">
  <h2 id="protein-heading">Protein</h2>
  {#if forge.target === null}
    <p><span class="figure big">{oneDecimal(forge.eaten)}</span> <span class="unit">g eaten</span></p>
    <p class="muted">Log your body weight below to get a daily target.</p>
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
  <button type="button" class="primary" onclick={onlogfood}>Log food</button>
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

<section class="card" aria-labelledby="weight-heading">
  <h2 id="weight-heading">Body weight</h2>
  <p class="muted">{weightNote}</p>
  <form novalidate onsubmit={saveWeight}>
    <label for="weight">Today's weight in kg</label>
    <div class="entry">
      <input
        id="weight"
        inputmode="decimal"
        autocomplete="off"
        enterkeyhint="done"
        aria-invalid={showError}
        aria-describedby={showError ? 'weight-error' : undefined}
        bind:value={weightText}
      />
      <button type="submit">Save</button>
    </div>
    {#if showError}
      <p id="weight-error" class="error">Enter a weight from 25 to 300 kg.</p>
    {/if}
  </form>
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

  form {
    display: grid;
    gap: 6px;
  }

  .entry {
    display: flex;
    gap: 12px;
  }
</style>
