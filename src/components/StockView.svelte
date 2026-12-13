<script lang="ts">
  import { amountLabel, freshness, PLACES, sortStock, useByLabel, type Place, type StockItem } from '../lib/calc/stock';
  import { daysBetween } from '../lib/calc/training';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import StockFormSheet from './StockFormSheet.svelte';
  import StockItemSheet from './StockItemSheet.svelte';

  let {
    data,
    forge,
    addPending = false,
    onaddstarted,
  }: { data: ForgeData; forge: ForgeState; addPending?: boolean; onaddstarted?: () => void } = $props();

  type Open = { kind: 'add' } | { kind: 'edit'; item: StockItem } | { kind: 'item'; itemId: string };
  let open = $state<Open | null>(null);
  let filter = $state<Place | 'all'>('all');

  // Quick add's "Add to my stock" lands here once, then the request is cleared.
  $effect(() => {
    if (addPending) {
      open = { kind: 'add' };
      onaddstarted?.();
    }
  });

  const counts = $derived(Object.fromEntries(PLACES.map((p) => [p.key, forge.stock.filter((s) => s.place === p.key).length])));
  const shown = $derived(sortStock(forge.stock.filter((s) => filter === 'all' || s.place === filter)));
  const due = $derived(forge.stock.filter((s) => ['past', 'soon'].includes(freshness(s, forge.today))).length);
  const placeLabel = (place: Place) => PLACES.find((p) => p.key === place)!.label;

  function detail(item: StockItem): string {
    const age = daysBetween(item.storedOn, forge.today);
    const when = age === 0 ? 'today' : age === 1 ? 'yesterday' : `${age} days ago`;
    return `${amountLabel(item.amount, item.unit)}, ${filter === 'all' ? `${placeLabel(item.place).toLowerCase()}, ` : ''}${item.kind === 'prep' ? 'cooked' : 'bought'} ${when}`;
  }
</script>

<section class="card" aria-labelledby="stock-heading">
  <h2 id="stock-heading">My stock</h2>
  {#if forge.stock.length === 0}
    <p class="muted">
      Nothing here yet. Add meal prep and food you bought, with a photo, so you can see what's in the freezer, fridge
      and cupboard before you shop or cook.
    </p>
  {:else}
    <p>
      {forge.stock.length} {forge.stock.length === 1 ? 'item' : 'items'}: {PLACES.filter((p) => counts[p.key] > 0)
        .map((p) => `${counts[p.key]} in the ${p.label.toLowerCase()}`)
        .join(', ')}.
      {#if due}<strong class="due">{due} to use soon.</strong>{/if}
    </p>
  {/if}
  <button type="button" class="primary" onclick={() => (open = { kind: 'add' })}>Add to my stock</button>
</section>

{#if forge.stock.length > 0}
  <div class="filters" role="group" aria-label="Show">
    <button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
    {#each PLACES as place (place.key)}
      <button type="button" aria-pressed={filter === place.key} onclick={() => (filter = place.key)}>{place.label}</button>
    {/each}
  </div>

  {#if shown.length === 0}
    <p class="muted">Nothing in the {placeLabel(filter as Place).toLowerCase()}.</p>
  {:else}
    <ul class="items">
      {#each shown as item (item.id)}
        {@const fresh = freshness(item, forge.today)}
        <li>
          <button type="button" class="item" onclick={() => (open = { kind: 'item', itemId: item.id })}>
            {#if item.photo}
              <img src={item.photo} alt="" width="64" height="64" />
            {:else}
              <span class="initial" aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span>
            {/if}
            <span class="text">
              <strong>{item.name}</strong>
              <small>{detail(item)}</small>
              {#if item.useBy}
                <small class:warn={fresh === 'past' || fresh === 'soon'}>
                  {fresh === 'past' ? 'Past: ' : fresh === 'soon' ? 'Soon: ' : ''}{useByLabel(item.useBy, forge.today)}
                </small>
              {/if}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/if}

{#if open?.kind === 'add'}
  <StockFormSheet {data} {forge} onclose={() => (open = null)} onsaved={(itemId) => (open = { kind: 'item', itemId })} />
{:else if open?.kind === 'edit'}
  <StockFormSheet {data} {forge} item={open.item} onclose={() => (open = null)} onsaved={(itemId) => (open = { kind: 'item', itemId })} />
{:else if open?.kind === 'item'}
  <StockItemSheet {data} {forge} itemId={open.itemId} onclose={() => (open = null)} onedit={(item) => (open = { kind: 'edit', item })} />
{/if}

<style>
  .due {
    color: var(--accent);
  }

  .filters {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  .filters button {
    padding: 0 4px;
    border-color: var(--border);
    font-weight: 400;
  }

  .filters button[aria-pressed='true'] {
    border: 2px solid var(--text);
    font-weight: 700;
  }

  .items {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .item {
    display: grid;
    grid-template-columns: 64px 1fr;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 80px;
    padding: 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--card);
    text-align: left;
    font-weight: 400;
  }

  .item img,
  .initial {
    width: 64px;
    height: 64px;
    border-radius: 8px;
    object-fit: cover;
  }

  .initial {
    display: grid;
    place-items: center;
    background: var(--glow);
    font-family: 'Barlow Condensed', 'Arial Narrow', sans-serif;
    font-size: 1.75rem;
    font-weight: 700;
  }

  .text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .text strong {
    overflow-wrap: anywhere;
  }

  .text small {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .text small.warn {
    color: var(--accent);
    font-weight: 600;
  }
</style>
