<script lang="ts">
  import { formatKcal, NUTRITION_LIMITS } from '../lib/calc/nutrition';
  import { MAX_FACTOR, MIN_FACTOR } from '../lib/calc/protein';
  import { LIMITS, readNumber, readWhole, REST_SECONDS } from '../lib/calc/validate';
  import { WATER } from '../lib/backup/backup';
  import BackupCard from '../components/BackupCard.svelte';
  import { hasUnsyncedChanges, signOutAndClear } from '../lib/data/auth';
  import { saveFiles } from '../lib/device/files';
  import { countPhotos, deleteAllPhotos, listPhotos, photoFileName } from '../lib/device/photos';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';

  let {
    data,
    forge,
    email,
    embers,
    ontoggleembers,
    onclose,
  }: {
    data: ForgeData;
    forge: ForgeState;
    email: string;
    embers: boolean;
    ontoggleembers: () => void;
    onclose: () => void;
  } = $props();

  const factor = $derived(forge.profile?.proteinFactor ?? 1.6);

  let weightText = $state('');
  let weightTried = $state(false);
  let weightSaved = $state('');
  const weight = $derived(readNumber(weightText, LIMITS.weightKg));
  const weightError = $derived(weightTried && weight === null);
  const weightNote = $derived.by(() => {
    if (forge.day.bodyWeightKg) return `${forge.day.bodyWeightKg} kg logged today.`;
    if (forge.profile?.weightKg) return `Last logged: ${forge.profile.weightKg} kg. Weigh in each morning for a steady trend.`;
    return 'Not logged yet. Your protein target is based on it.';
  });

  function saveWeight(event: SubmitEvent) {
    event.preventDefault();
    weightTried = true;
    if (weight === null) return;
    data.setWeight(weight);
    weightSaved = `Saved ${weight} kg for today.`;
    weightText = '';
    weightTried = false;
  }

  const calorieGoal = $derived(forge.profile?.calorieGoal ?? null);
  let kcalText = $state('');
  let kcalTried = $state(false);
  const kcal = $derived(readWhole(kcalText, NUTRITION_LIMITS.calorieGoal));
  const kcalError = $derived(kcalTried && kcal === null);

  function saveCalories(event: SubmitEvent) {
    event.preventDefault();
    kcalTried = true;
    if (kcal === null) return;
    data.setCalorieGoal(kcal);
    kcalText = '';
    kcalTried = false;
  }

  function stepFactor(change: number) {
    const next = Math.round((factor + change) * 10) / 10;
    data.setFactor(Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, next)));
  }

  const restSeconds = $derived(forge.profile?.restSeconds ?? REST_SECONDS.default);
  const restLabel = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  function stepRest(change: number) {
    const next = Math.min(REST_SECONDS.max, Math.max(REST_SECONDS.min, restSeconds + change));
    data.setRestSeconds(next);
  }

  const waterGoal = $derived(forge.profile?.waterGoal ?? WATER.goalDefault);

  let step = $state<'idle' | 'working' | 'unsynced' | 'photos' | 'failed'>('idle');
  let photoCount = $state(0);
  let copyMessage = $state('');

  async function signOutNow(deletePhotos: boolean) {
    step = 'working';
    try {
      if (deletePhotos) await deleteAllPhotos();
      await signOutAndClear();
    } catch {
      step = 'failed';
    }
  }

  /** Photos are never uploaded, so signing out asks what happens to them each time. */
  async function askAboutPhotos() {
    step = 'working';
    photoCount = await countPhotos().catch(() => 0);
    if (photoCount > 0) step = 'photos';
    else await signOutNow(false);
  }

  async function requestSignOut() {
    step = 'working';
    if (await hasUnsyncedChanges()) step = 'unsynced';
    else await askAboutPhotos();
  }

  async function saveCopies() {
    copyMessage = 'Preparing copies.';
    try {
      const photos = await listPhotos();
      const used = new Map<string, number>();
      const files = photos.map((photo) => {
        const base = photoFileName(photo);
        const index = used.get(base) ?? 0;
        used.set(base, index + 1);
        return new File([photo.image], photoFileName(photo, index), { type: 'image/jpeg' });
      });
      const result = await saveFiles(files);
      copyMessage = result === 'cancelled' ? 'Nothing was saved.' : `Saved ${files.length === 1 ? '1 copy' : `${files.length} copies`}. Check they arrived before deleting.`;
    } catch {
      copyMessage = 'The copies could not be saved. Try again.';
    }
  }
</script>

<div class="stack">
  <header>
    <h1>Settings</h1>
    <button type="button" onclick={onclose}>Done</button>
  </header>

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
          aria-invalid={weightError}
          aria-describedby={weightError ? 'weight-error' : undefined}
          bind:value={weightText}
        />
        <button type="submit">Save</button>
      </div>
      {#if weightError}
        <p id="weight-error" class="error">Enter a weight from 25 to 300 kg.</p>
      {:else if weightSaved}
        <p role="status" class="muted">{weightSaved}</p>
      {/if}
    </form>
  </section>

  <section class="card" aria-labelledby="factor-heading">
    <h2 id="factor-heading">Protein target</h2>
    <p class="muted">Grams of protein per kg of body weight, from 1.4 to 2.0.</p>
    <div class="stepper">
      <button
        type="button"
        aria-label="Lower to {(factor - 0.1).toFixed(1)} g per kg"
        disabled={factor <= MIN_FACTOR}
        onclick={() => stepFactor(-0.1)}>&minus;</button
      >
      <p aria-live="polite"><span class="figure">{factor.toFixed(1)}</span> g per kg</p>
      <button
        type="button"
        aria-label="Raise to {(factor + 0.1).toFixed(1)} g per kg"
        disabled={factor >= MAX_FACTOR}
        onclick={() => stepFactor(0.1)}>+</button
      >
    </div>
    <p>
      {forge.target !== null && forge.profile?.weightKg
        ? `${forge.target} g a day at ${forge.profile.weightKg} kg.`
        : 'Add your body weight above to see your target.'}
    </p>
  </section>

  <section class="card" aria-labelledby="kcal-heading">
    <h2 id="kcal-heading">Calorie goal</h2>
    <p class="muted">
      {calorieGoal
        ? `${formatKcal(calorieGoal)} kcal a day. Today shows how close you are.`
        : 'No goal set. Today still adds up calories, carbs and fat.'}
    </p>
    <form novalidate onsubmit={saveCalories}>
      <label for="kcal">{calorieGoal ? 'New goal in kcal' : 'Daily goal in kcal'}</label>
      <div class="entry">
        <input
          id="kcal"
          inputmode="numeric"
          autocomplete="off"
          enterkeyhint="done"
          aria-invalid={kcalError}
          aria-describedby={kcalError ? 'kcal-error' : undefined}
          bind:value={kcalText}
        />
        <button type="submit">Save</button>
      </div>
      {#if kcalError}
        <p id="kcal-error" class="error">Enter a whole number from 800 to 6000.</p>
      {/if}
    </form>
    {#if calorieGoal}
      <button type="button" onclick={() => data.setCalorieGoal(null)}>Remove the goal</button>
    {/if}
  </section>

  <section class="card" aria-labelledby="rest-heading">
    <h2 id="rest-heading">Rest timer</h2>
    <p class="muted">Starts by itself each time you log a set.</p>
    <div class="stepper">
      <button
        type="button"
        aria-label="Shorten rest to {restLabel(restSeconds - REST_SECONDS.step)}"
        disabled={restSeconds <= REST_SECONDS.min}
        onclick={() => stepRest(-REST_SECONDS.step)}>&minus;</button
      >
      <p aria-live="polite"><span class="figure">{restLabel(restSeconds)}</span> min</p>
      <button
        type="button"
        aria-label="Lengthen rest to {restLabel(restSeconds + REST_SECONDS.step)}"
        disabled={restSeconds >= REST_SECONDS.max}
        onclick={() => stepRest(REST_SECONDS.step)}>+</button
      >
    </div>
  </section>

  <section class="card" aria-labelledby="water-heading">
    <h2 id="water-heading">Water goal</h2>
    <p class="muted">Glasses of {WATER.glassMl} ml a day.</p>
    <div class="stepper">
      <button
        type="button"
        aria-label="Lower goal to {waterGoal - 1} glasses"
        disabled={waterGoal <= WATER.goalMin}
        onclick={() => data.setWaterGoal(waterGoal - 1)}>&minus;</button
      >
      <p aria-live="polite"><span class="figure">{waterGoal}</span> glasses</p>
      <button
        type="button"
        aria-label="Raise goal to {waterGoal + 1} glasses"
        disabled={waterGoal >= WATER.goalMax}
        onclick={() => data.setWaterGoal(waterGoal + 1)}>+</button
      >
    </div>
  </section>

  <BackupCard {data} />

  <section class="card">
    <h2>Embers and lava</h2>
    <p class="muted">
      Floating sparks behind the screen and the dripping anvil on rest days. Both stay still when your phone has
      reduce motion on.
    </p>
    <button type="button" onclick={ontoggleembers}>
      {embers ? 'Turn embers and lava off' : 'Turn embers and lava on'}
    </button>
  </section>

  <section class="card">
    <h2>Account</h2>
    <p class="muted">Signed in as {email || 'the local test owner'}</p>

    {#if step === 'unsynced'}
      <p role="alert">
        Some changes have not reached the server yet. Signing out now deletes them from this phone
        for good. Connect to the internet and try again to keep them.
      </p>
      <button type="button" onclick={() => (step = 'idle')}>Stay signed in</button>
      <button type="button" onclick={askAboutPhotos}>Delete unsynced changes and sign out</button>
    {:else if step === 'photos'}
      <p role="alert">
        {photoCount === 1
          ? 'This phone has 1 progress photo. It is not stored anywhere else. What should happen to it?'
          : `This phone has ${photoCount} progress photos. They are not stored anywhere else. What should happen to them?`}
      </p>
      <button type="button" onclick={saveCopies}>{photoCount === 1 ? 'Save a copy first' : 'Save copies first'}</button>
      {#if copyMessage}<p role="status" class="muted">{copyMessage}</p>{/if}
      <button type="button" onclick={() => signOutNow(false)}>Keep photos on this phone and sign out</button>
      <button type="button" onclick={() => signOutNow(true)}>Delete photos and sign out</button>
      <button type="button" onclick={() => ((step = 'idle'), (copyMessage = ''))}>Stay signed in</button>
    {:else if step === 'failed'}
      <p role="alert">
        Stored data could not be cleared. Close other Forge tabs, reload, then sign out again.
      </p>
      <button type="button" onclick={() => window.location.reload()}>Reload Forge</button>
    {:else}
      <button type="button" disabled={step === 'working'} onclick={requestSignOut}>
        {step === 'working' ? 'Signing out' : 'Sign out and clear this phone'}
      </button>
    {/if}
  </section>
</div>

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  p {
    overflow-wrap: anywhere;
  }

  form {
    display: grid;
    gap: 6px;
  }

  .entry {
    display: flex;
    gap: 12px;
  }

  .stepper {
    display: grid;
    grid-template-columns: 56px 1fr 56px;
    align-items: center;
    gap: 12px;
    text-align: center;
  }

  .stepper button {
    padding: 0;
    font-size: 1.5rem;
  }

  .stepper .figure {
    color: var(--accent);
    font-size: 2.5rem;
  }
</style>
