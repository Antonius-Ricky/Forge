<script lang="ts">
  import { registerSW } from 'virtual:pwa-register';
  import Embers from './components/Embers.svelte';
  import QuickSheet from './components/QuickSheet.svelte';
  import { dateFromKey } from './lib/calc/dates';
  import RestTimerIsland from './components/RestTimerIsland.svelte';
  import TabBar, { type Tab } from './components/TabBar.svelte';
  import { watchSession, type Session } from './lib/data/auth';
  import { isConfigured } from './lib/data/firebaseConfig';
  import { ForgeData, type ForgeState } from './lib/data/forgeData';
  import Food from './screens/Food.svelte';
  import Progress from './screens/Progress.svelte';
  import Settings from './screens/Settings.svelte';
  import SignIn from './screens/SignIn.svelte';
  import Today from './screens/Today.svelte';
  import Workout from './screens/Workout.svelte';

  const EMBERS_KEY = 'forge.embers';

  let session = $state<Session>({ status: 'loading' });
  let tab = $state<Tab>('Today');
  let settingsOpen = $state(false);
  let quickOpen = $state(false);
  /** Set by Quick add's "Scan a barcode"; the Food screen clears it once the scanner is open. */
  let scanPending = $state(false);
  /** Set by Quick add's "Add to my stock"; cleared once the form is open. */
  let stockPending = $state(false);
  let foodView = $state<'log' | 'stock'>('log');
  let embers = $state(localStorage.getItem(EMBERS_KEY) !== 'off');
  let updateReady = $state(false);
  let data = $state.raw<ForgeData | null>(null);
  let forge = $state.raw<ForgeState | null>(null);

  const uid = $derived(session.status === 'allowed' ? session.uid : null);
  const updateApp = registerSW({ onNeedRefresh: () => (updateReady = true) });

  $effect(() => {
    if (!isConfigured) return;
    return watchSession((next) => (session = next));
  });

  $effect(() => {
    if (!uid) return;
    const next = new ForgeData(uid, (state) => (forge = state));
    data = next;
    forge = next.state;
    return () => {
      next.dispose();
      data = null;
      forge = null;
    };
  });

  function toggleEmbers() {
    embers = !embers;
    localStorage.setItem(EMBERS_KEY, embers ? 'on' : 'off');
  }

  function selectTab(next: Tab) {
    tab = next;
    settingsOpen = false;
    window.scrollTo(0, 0);
  }

  function quickGo(where: 'food' | 'scan' | 'workout' | 'stock') {
    quickOpen = false;
    selectTab(where === 'workout' ? 'Workout' : 'Food');
    foodView = where === 'stock' ? 'stock' : where === 'workout' ? foodView : 'log';
    if (where === 'scan') scanPending = true;
    if (where === 'stock') stockPending = true;
  }

  function openStock() {
    foodView = 'stock';
    selectTab('Food');
  }

  const todayLabel = $derived(
    forge ? dateFromKey(forge.today).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : '',
  );
</script>

{#if !isConfigured}
  <main>
    <div class="card">
      <h1>Forge is not set up</h1>
      <p>Add your Firebase web config to src/lib/data/firebaseConfig.ts, then build again.</p>
    </div>
  </main>
{:else if session.status === 'loading' || session.status === 'checking'}
  <main>
    <p role="status">Checking your sign-in</p>
  </main>
{:else if session.status === 'signedOut'}
  <SignIn refused={session.refused} />
{:else if session.status === 'error'}
  <main>
    <div class="card" role="alert">
      <h1>Forge could not open</h1>
      <p>The database did not answer. Check your connection and reload.</p>
      <button type="button" onclick={() => window.location.reload()}>Reload Forge</button>
    </div>
  </main>
{:else}
  {#if embers}
    <Embers />
  {/if}

  <main>
    <RestTimerIsland />

    {#if updateReady}
      <button type="button" class="primary" onclick={() => updateApp(true)}>
        Update Forge to the new version
      </button>
    {/if}

    {#if forge?.error && data}
      <div class="card" role="alert">
        <p>{forge.error}</p>
        <button type="button" onclick={() => data?.clearError()}>Dismiss</button>
      </div>
    {/if}

    {#if !data || !forge || !forge.ready}
      <p role="status">Loading your data</p>
    {:else if settingsOpen}
      <Settings
        {data}
        {forge}
        email={session.email}
        {embers}
        ontoggleembers={toggleEmbers}
        onclose={() => (settingsOpen = false)}
      />
    {:else}
      <header>
        <span class="avatar" aria-hidden="true">A</span>
        <div class="hello">
          {#if tab === 'Today'}
            <h1>Hi, Amory</h1>
            <p class="muted">{todayLabel}</p>
          {:else}
            <p class="muted">Hi, Amory</p>
            <h1>{tab}</h1>
          {/if}
        </div>
        <button type="button" class="gear" aria-label="Settings" onclick={() => (settingsOpen = true)}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8ZM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
          </svg>
        </button>
      </header>
      {#if forge.syncing}
        <p class="sync" role="status">Waiting to sync</p>
      {/if}

      {#if tab === 'Today'}
        <Today
          {data}
          {forge}
          animate={embers}
          onlogfood={() => ((foodView = 'log'), selectTab('Food'))}
          onopenworkout={() => selectTab('Workout')}
          onopenstock={openStock}
        />
      {:else if tab === 'Food'}
        <Food
          {data}
          {forge}
          {scanPending}
          onscanstarted={() => (scanPending = false)}
          view={foodView}
          onview={(next) => (foodView = next)}
          {stockPending}
          onstockstarted={() => (stockPending = false)}
        />
      {:else if tab === 'Workout'}
        <Workout {data} {forge} />
      {:else}
        <Progress {data} {forge} onsettings={() => (settingsOpen = true)} />
      {/if}
    {/if}
  </main>

  <TabBar current={tab} onselect={selectTab} onquick={() => (quickOpen = true)} />
  {#if quickOpen && data && forge?.ready}
    <QuickSheet {data} {forge} ongo={quickGo} onclose={() => (quickOpen = false)} />
  {/if}
{/if}

<style>
  main {
    display: grid;
    align-content: start;
    gap: 24px;
    max-width: 560px;
    margin: 0 auto;
    padding: calc(20px + env(safe-area-inset-top)) max(16px, env(safe-area-inset-right))
      calc(var(--tabbar-height) + 32px + env(safe-area-inset-bottom))
      max(16px, env(safe-area-inset-left));
  }

  header {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
  }

  .hello {
    display: grid;
    min-width: 0;
  }

  .hello h1 {
    overflow-wrap: anywhere;
  }

  .avatar {
    display: grid;
    width: 48px;
    height: 48px;
    place-items: center;
    border: 2px solid var(--accent);
    border-radius: 50%;
    background: var(--glow);
    font-family: 'Barlow Condensed', 'Arial Narrow', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
  }

  .gear {
    display: grid;
    width: 48px;
    padding: 0;
    place-items: center;
    border-color: var(--border);
  }

  .gear path {
    fill: currentColor;
    fill-rule: evenodd;
  }

  .sync {
    margin-top: -16px;
    color: var(--muted);
    font-size: 0.875rem;
  }
</style>
