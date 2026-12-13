<script lang="ts">
  import { countBackup, MAX_BACKUP_BYTES, parseBackup, type Backup, type BackupCounts } from '../lib/backup/backup';
  import { dateFromKey, localDateKey } from '../lib/calc/dates';
  import type { ForgeData } from '../lib/data/forgeData';
  import { saveFile } from '../lib/device/files';

  let { data }: { data: ForgeData } = $props();

  const LAST_EXPORT_KEY = 'forge.lastExport';

  type Step =
    | { kind: 'idle' }
    | { kind: 'working'; label: string }
    | { kind: 'exportReady'; name: string; json: string; counts: BackupCounts }
    | { kind: 'importReady'; backup: Backup; counts: BackupCounts }
    | { kind: 'done'; message: string }
    | { kind: 'error'; message: string };

  let step = $state<Step>({ kind: 'idle' });
  let lastExport = $state(localStorage.getItem(LAST_EXPORT_KEY) ?? '');
  let fileInput: HTMLInputElement;

  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const describe = (counts: BackupCounts) =>
    [
      plural(counts.foods, 'food', 'foods'),
      plural(counts.meals, 'meal', 'meals'),
      plural(counts.days, 'day of logs', 'days of logs'),
      plural(counts.exercises, 'exercise', 'exercises'),
      plural(counts.workouts, 'workout', 'workouts'),
      plural(counts.stock, 'stock item', 'stock items'),
    ].join(', ') + (counts.settings ? ', and your settings' : '');

  const lastExportLabel = $derived(
    lastExport
      ? `Last saved from this device: ${dateFromKey(lastExport).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.`
      : 'No backup saved from this device yet.',
  );

  // Two taps on purpose: the iPhone Share sheet only opens straight from a tap, not after a wait.
  async function prepareExport() {
    step = { kind: 'working', label: 'Collecting your data' };
    try {
      const backup = await data.exportBackup();
      step = {
        kind: 'exportReady',
        name: `forge-backup-${localDateKey(new Date())}.json`,
        json: JSON.stringify(backup, null, 1),
        counts: countBackup(backup),
      };
    } catch {
      step = { kind: 'error', message: 'Forge could not read your data. Check your connection and try again.' };
    }
  }

  async function saveExport() {
    if (step.kind !== 'exportReady') return;
    const { name, json } = step;
    try {
      const result = await saveFile(name, json);
      if (result === 'cancelled') return;
      lastExport = localDateKey(new Date());
      localStorage.setItem(LAST_EXPORT_KEY, lastExport);
      step = { kind: 'done', message: `Saved ${name}. Keep it somewhere other than this phone.` };
    } catch {
      step = { kind: 'error', message: 'The file could not be saved. Try again.' };
    }
  }

  async function chooseImport(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      step = { kind: 'error', message: 'This file is larger than 10 MB, so it is not a Forge backup.' };
      return;
    }
    step = { kind: 'working', label: 'Checking the file' };
    const result = parseBackup(await file.text());
    step =
      'error' in result
        ? { kind: 'error', message: result.error }
        : { kind: 'importReady', backup: result.backup, counts: countBackup(result.backup) };
  }

  function runImport() {
    if (step.kind !== 'importReady') return;
    data.importBackup(step.backup);
    step = {
      kind: 'done',
      message: 'Imported. Matching items were updated and nothing was deleted. Changes sync when you are online.',
    };
  }
</script>

<section class="card" aria-labelledby="backup-heading">
  <h2 id="backup-heading">Backup</h2>
  <p class="muted">
    The free Firebase plan keeps no backups for you, so save a file now and then. {lastExportLabel}
  </p>

  <div aria-live="polite" class="stack">
    {#if step.kind === 'working'}
      <p role="status">{step.label}</p>
    {:else if step.kind === 'exportReady'}
      <p>Ready: {describe(step.counts)}.</p>
      <button type="button" class="primary" onclick={saveExport}>Save backup file</button>
      <button type="button" onclick={() => (step = { kind: 'idle' })}>Cancel</button>
    {:else if step.kind === 'importReady'}
      <p>This file has {describe(step.counts)}.</p>
      <p class="muted">Items in the file replace matching items in Forge. Nothing else is deleted.</p>
      <button type="button" class="primary" onclick={runImport}>Import into Forge</button>
      <button type="button" onclick={() => (step = { kind: 'idle' })}>Cancel</button>
    {:else if step.kind === 'done'}
      <p role="status">{step.message}</p>
    {:else if step.kind === 'error'}
      <p class="error" role="alert">{step.message}</p>
    {/if}
  </div>

  {#if step.kind !== 'exportReady' && step.kind !== 'importReady'}
    <button type="button" disabled={step.kind === 'working'} onclick={prepareExport}>Create backup file</button>
    <button type="button" disabled={step.kind === 'working'} onclick={() => fileInput.click()}>
      Import a backup file
    </button>
  {/if}
  <input
    bind:this={fileInput}
    class="sr-only"
    type="file"
    accept="application/json,.json"
    tabindex="-1"
    aria-hidden="true"
    onchange={chooseImport}
  />
</section>
