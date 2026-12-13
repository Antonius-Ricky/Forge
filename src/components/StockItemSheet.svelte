<script lang="ts">
  import { untrack } from 'svelte';
  import { addDays } from '../lib/calc/dates';
  import { proteinGrams } from '../lib/calc/protein';
  import { longDate } from '../lib/calc/progress';
  import { amountLabel, freshness, gramsFor, PLACES, UNITS, useByLabel, type Place, type StockItem } from '../lib/calc/stock';
  import { daysBetween } from '../lib/calc/training';
  import { readNumber } from '../lib/calc/validate';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    itemId,
    onclose,
    onedit,
  }: { data: ForgeData; forge: ForgeState; itemId: string; onclose: () => void; onedit: (item: StockItem) => void } = $props();

  const id = $props.id();
  const item = $derived(forge.stock.find((s) => s.id === itemId) ?? null);
  const food = $derived(item?.foodId ? (forge.foods.find((f) => f.id === item.foodId) ?? null) : null);
  const unit = $derived(UNITS.find((u) => u.key === item?.unit) ?? UNITS[0]);
  const fresh = $derived(item ? freshness(item, forge.today) : 'none');
  const age = $derived(item ? daysBetween(item.storedOn, forge.today) : 0);

  let takeText = $state('1');
  // Groceries are usually cooked into something else, so logging starts off for them.
  let logIt = $state(untrack(() => forge.stock.find((s) => s.id === itemId)?.kind === 'prep'));
  let message = $state('');
  let confirmingDelete = $state(false);
  const take = $derived(item ? readNumber(takeText, { min: 0.1, max: item.amount }) : null);
  const grams = $derived(item && take !== null ? gramsFor(item, take) : null);
  const willLog = $derived(Boolean(food && grams !== null && logIt));

  function takeOut(event: SubmitEvent) {
    event.preventDefault();
    if (!item || take === null) return;
    const name = item.name;
    const used = data.useStock(item, take, willLog ? grams : null);
    const logged = willLog ? ` Logged ${grams} g of ${food!.name} for today.` : '';
    if (used) {
      message = '';
      onclose();
      return;
    }
    message = `Took out ${amountLabel(take, item.unit)} of ${name}.${logged}`;
    takeText = '1';
  }

  /** Thawed meal prep keeps about 3 days in the fridge, thawed raw food about 2. */
  function move(place: Place) {
    if (!item) return;
    const thawing = item.place === 'freezer' && place === 'fridge';
    const useBy = thawing ? addDays(forge.today, item.kind === 'prep' ? 3 : 2) : item.useBy;
    data.moveStock(item, place, useBy);
    message = thawing
      ? `Moved to the fridge to thaw. Use by ${longDate(useBy!)}; thawed food shouldn't go back in the freezer.`
      : `Moved to the ${PLACES.find((p) => p.key === place)!.label.toLowerCase()}.`;
  }

  function remove() {
    if (item) data.deleteStockItem(item.id);
    onclose();
  }
</script>

<Sheet title={item?.name ?? 'Stock item'} {onclose}>
  {#if !item}
    <p class="muted">This item is no longer in stock.</p>
  {:else}
    {#if item.photo}<img class="photo" src={item.photo} alt="Photo of {item.name}" />{/if}

    <dl class="facts">
      <div><dt>Left</dt><dd>{amountLabel(item.amount, item.unit)}</dd></div>
      <div><dt>Where</dt><dd>{PLACES.find((p) => p.key === item.place)!.label}</dd></div>
      <div>
        <dt>{item.kind === 'prep' ? 'Cooked' : 'Bought'}</dt>
        <dd>{age === 0 ? 'Today' : age === 1 ? 'Yesterday' : `${age} days ago`}</dd>
      </div>
      <div>
        <dt>Use by</dt>
        <dd class:warn={fresh === 'past' || fresh === 'soon'}>
          {item.useBy ? `${longDate(item.useBy)}, ${useByLabel(item.useBy, forge.today)}` : 'No date'}
        </dd>
      </div>
    </dl>
    {#if fresh === 'past'}
      <p class="alert" role="note">
        <strong>Past its use-by date.</strong> When in doubt, throw it out: food can be unsafe without looking or smelling off.
      </p>
    {/if}

    <form class="stack take" novalidate onsubmit={takeOut}>
      <h3>Take some out</h3>
      <div class="field">
        <label for="{id}-take">How many {unit.many}</label>
        <input id="{id}-take" inputmode="decimal" autocomplete="off" aria-invalid={take === null && takeText !== ''} bind:value={takeText} />
        {#if take === null && takeText !== ''}
          <p class="error">Enter an amount up to {amountLabel(item.amount, item.unit)}.</p>
        {/if}
      </div>
      {#if food && grams !== null}
        <label class="check">
          <input type="checkbox" bind:checked={logIt} />
          Log {grams} g of {food.name} for today ({Math.round(proteinGrams(grams, food.proteinPer100g))} g protein)
        </label>
      {:else if food}
        <p class="muted small">Add the grams in one {unit.one} with Edit to log it when you eat it.</p>
      {/if}
      {#if item.kind === 'bought'}
        <p class="muted small">Using it to cook? Take it out here, then log the meal you make.</p>
      {/if}
      <button type="submit" class="primary" disabled={take === null}>
        {take !== null && take >= item.amount ? 'Take out the last of it' : willLog ? 'Take out and log it' : 'Take out'}
      </button>
    </form>
    {#if message}<p role="status" class="muted">{message}</p>{/if}

    <div class="moves" role="group" aria-label="Move to">
      {#each PLACES.filter((p) => p.key !== item.place) as place (place.key)}
        <button type="button" onclick={() => move(place.key)}>
          {item.place === 'freezer' && place.key === 'fridge' ? 'Move to fridge to thaw' : `Move to ${place.label.toLowerCase()}`}
        </button>
      {/each}
    </div>

    <button type="button" onclick={() => onedit(item)}>Edit</button>
    {#if !confirmingDelete}
      <button type="button" onclick={() => (confirmingDelete = true)}>Remove from stock</button>
    {:else}
      <div class="card confirm" role="alert">
        <p>Remove {item.name} from your stock? Nothing is logged.</p>
        <button type="button" onclick={remove}>Remove for good</button>
        <button type="button" onclick={() => (confirmingDelete = false)}>Keep it</button>
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .photo {
    width: 100%;
    max-height: 320px;
    border-radius: var(--radius);
    object-fit: cover;
  }

  .facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }

  .facts div {
    display: grid;
    gap: 2px;
    padding: 10px;
    border-radius: var(--radius);
    background: var(--bg);
  }

  .facts dt {
    color: var(--muted);
    font-size: 0.8125rem;
  }

  .facts dd {
    margin: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .facts .warn {
    color: var(--accent);
  }

  .alert {
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
  }

  .take {
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }

  .check {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    cursor: pointer;
  }

  .check input {
    width: 22px;
    height: 22px;
    flex: none;
    accent-color: var(--accent);
  }

  .moves {
    display: grid;
    gap: 8px;
  }

  .small {
    font-size: 0.875rem;
  }

  .confirm {
    background: var(--bg);
  }
</style>
