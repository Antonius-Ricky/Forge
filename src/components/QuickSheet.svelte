<script lang="ts">
  import { WATER } from '../lib/backup/backup';
  import { LIMITS, readNumber } from '../lib/calc/validate';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  type Go = 'food' | 'scan' | 'workout' | 'stock';

  let {
    data,
    forge,
    ongo,
    onclose,
  }: { data: ForgeData; forge: ForgeState; ongo: (where: Go) => void; onclose: () => void } = $props();

  const id = $props.id();
  const water = $derived(forge.day.water);
  const goal = $derived(forge.profile?.waterGoal ?? WATER.goalDefault);
  let weightText = $state('');
  let tried = $state(false);
  let saved = $state('');
  const weight = $derived(readNumber(weightText, LIMITS.weightKg));

  function saveWeight(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (weight === null) return;
    data.setWeight(weight);
    saved = `Saved ${weight} kg for today.`;
    weightText = '';
    tried = false;
  }
</script>

<Sheet title="Quick add" {onclose}>
  <div class="go">
    <button type="button" class="primary" onclick={() => ongo('food')}>Log food</button>
    <button type="button" onclick={() => ongo('scan')}>Scan a barcode</button>
    <button type="button" onclick={() => ongo('stock')}>Add to my stock</button>
    <button type="button" onclick={() => ongo('workout')}>{forge.routine ? `Open ${forge.routine.name}` : 'Open workout'}</button>
  </div>

  <div class="water">
    <p><strong>Water</strong> <span class="muted">{water} of {goal} glasses</span></p>
    <button type="button" disabled={water >= WATER.max} onclick={() => data.setWater(water + 1)}>Add a glass</button>
  </div>

  <form class="weight" novalidate onsubmit={saveWeight}>
    <label for="{id}-weight">Body weight in kg</label>
    <div class="entry">
      <input id="{id}-weight" inputmode="decimal" autocomplete="off" aria-invalid={tried && weight === null} bind:value={weightText} />
      <button type="submit">Save</button>
    </div>
    {#if tried && weight === null}<p class="error">Enter a weight from 25 to 300 kg.</p>{/if}
    {#if saved}<p role="status" class="muted">{saved}</p>{/if}
  </form>
</Sheet>

<style>
  .go {
    display: grid;
    gap: 8px;
  }

  .water {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }

  .weight {
    display: grid;
    gap: 6px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }

  .entry {
    display: flex;
    gap: 12px;
  }
</style>
