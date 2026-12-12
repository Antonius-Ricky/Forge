<script lang="ts">
  import { untrack } from 'svelte';
  import { MEASUREMENT_CM, MEASUREMENTS, type MeasurementKey, type Measurements } from '../lib/calc/progress';
  import { formatKg } from '../lib/calc/training';
  import { readNumber } from '../lib/calc/validate';
  import type { ForgeData } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let { data, today, onclose }: { data: ForgeData; today: Measurements; onclose: () => void } = $props();

  const id = $props.id();
  const start = untrack(() => today);
  let texts = $state<Record<MeasurementKey, string>>(
    Object.fromEntries(MEASUREMENTS.map(({ key }) => [key, start[key] === undefined ? '' : formatKg(start[key])])) as Record<MeasurementKey, string>,
  );
  let tried = $state(false);

  const read = (text: string) => (text.trim() === '' ? null : readNumber(text, MEASUREMENT_CM));
  const invalid = (key: MeasurementKey) => texts[key].trim() !== '' && read(texts[key]) === null;
  const anyInvalid = $derived(MEASUREMENTS.some(({ key }) => invalid(key)));

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (anyInvalid) return;
    const values = Object.fromEntries(MEASUREMENTS.map(({ key }) => [key, read(texts[key])])) as Record<MeasurementKey, number | null>;
    data.setMeasurements(values);
    onclose();
  }
</script>

<Sheet title="Today's measurements" {onclose}>
  <form class="stack" novalidate onsubmit={submit}>
    <p class="muted">In cm. Fill in only what you measured; an empty field removes today's value.</p>
    <div class="grid">
      {#each MEASUREMENTS as { key, label } (key)}
        <div class="field">
          <label for="{id}-{key}">{label}</label>
          <input
            id="{id}-{key}"
            inputmode="decimal"
            autocomplete="off"
            aria-invalid={tried && invalid(key)}
            aria-describedby={tried && invalid(key) ? `${id}-error` : undefined}
            bind:value={texts[key]}
          />
        </div>
      {/each}
    </div>
    {#if tried && anyInvalid}
      <p id="{id}-error" class="error">Use numbers from 10 to 300 cm in the marked fields.</p>
    {/if}
    <button type="submit" class="primary">Save measurements</button>
  </form>
</Sheet>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
</style>
