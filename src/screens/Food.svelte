<script lang="ts">
  import BarcodeScanSheet from '../components/BarcodeScanSheet.svelte';
  import FoodFormSheet from '../components/FoodFormSheet.svelte';
  import FoodLogSheet from '../components/FoodLogSheet.svelte';
  import MealSheet from '../components/MealSheet.svelte';
  import SaveMealSheet from '../components/SaveMealSheet.svelte';
  import StockView from '../components/StockView.svelte';
  import { formatKcal, formatMg, SODIUM, sodiumDay, sodiumLevel, totals } from '../lib/calc/nutrition';
  import { fillSuggestions, oneDecimal, proteinGrams, totalProtein } from '../lib/calc/protein';
  import type { Food, FoodEntry, ForgeData, ForgeState } from '../lib/data/forgeData';

  let {
    data,
    forge,
    scanPending = false,
    onscanstarted,
    view,
    onview,
    stockPending = false,
    onstockstarted,
  }: {
    data: ForgeData;
    forge: ForgeState;
    scanPending?: boolean;
    onscanstarted?: () => void;
    view: 'log' | 'stock';
    onview: (view: 'log' | 'stock') => void;
    stockPending?: boolean;
    onstockstarted?: () => void;
  } = $props();

  type Open =
    | { kind: 'log'; food: Food; grams?: number }
    | { kind: 'entry'; entry: FoodEntry }
    | { kind: 'form'; food?: Food; name?: string; barcode?: string }
    | { kind: 'scan' }
    | { kind: 'meal'; mealId: string }
    | { kind: 'saveMeal' };

  let open = $state<Open | null>(null);

  // Quick add's "Scan a barcode" lands here once, then the request is cleared.
  $effect(() => {
    if (scanPending) {
      open = { kind: 'scan' };
      onscanstarted?.();
    }
  });
  let query = $state('');

  const term = $derived(query.trim().toLowerCase());
  const matches = $derived(forge.foods.filter((food) => food.name.toLowerCase().includes(term)));
  const favorites = $derived(forge.foods.filter((food) => food.favorite));
  const recent = $derived(
    forge.foods
      .filter((food) => food.lastUsed !== null && !food.favorite)
      .sort((a, b) => (b.lastUsed ?? 0) - (a.lastUsed ?? 0))
      .slice(0, 6),
  );
  const suggestions = $derived.by(() => {
    if (forge.remaining === null || forge.remaining <= 0) return [];
    const usual = forge.foods.filter((food) => food.favorite || food.lastUsed !== null);
    return fillSuggestions(usual.length > 0 ? usual : forge.foods, forge.remaining).slice(0, 3);
  });

  /** A barcode you saved before opens its food without going online. */
  function scanned(code: string) {
    const known = forge.foods.find((food) => food.barcode === code);
    open = known ? { kind: 'log', food: known } : { kind: 'form', barcode: code };
  }

  function saved(food: Food, isNew: boolean) {
    open = isNew ? { kind: 'log', food } : null;
    if (isNew) query = '';
  }
</script>

{#snippet foodList(foods: Food[])}
  <ul class="list">
    {#each foods as food (food.id)}
      <li>
        <button type="button" class="row" onclick={() => (open = { kind: 'log', food })}>
          <span
            >{food.name}{#if food.kcalPer100g !== null || food.sodiumPer100g !== null}<small
                >{[
                  food.kcalPer100g !== null ? `${formatKcal(food.kcalPer100g)} kcal per 100 g` : '',
                  food.sodiumPer100g !== null && sodiumLevel(food.sodiumPer100g) === 'high' ? 'high in sodium' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}</small
              >{/if}</span
          >
          <span class="amount">{oneDecimal(food.proteinPer100g)} g per 100 g</span>
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

<div class="views" role="group" aria-label="Food screen">
  <button type="button" aria-pressed={view === 'log'} onclick={() => onview('log')}>Food log</button>
  <button type="button" aria-pressed={view === 'stock'} onclick={() => onview('stock')}>
    My stock{forge.stock.length ? ` (${forge.stock.length})` : ''}
  </button>
</div>

{#if view === 'stock'}
  <StockView {data} {forge} addPending={stockPending} onaddstarted={onstockstarted} />
{:else}
<div class="summary">
  <p>
    <span class="figure">{Math.round(forge.eaten)} g</span>
    <span class="muted">
      protein today{forge.target !== null ? ` of ${forge.target} g` : ''}
    </span>
  </p>
  <p class="muted">
    {formatKcal(forge.totals.kcal)} kcal{forge.profile?.calorieGoal ? ` of ${formatKcal(forge.profile.calorieGoal)}` : ''},
    {Math.round(forge.totals.carbs)} g carbs, {Math.round(forge.totals.fat)} g fat, {formatMg(forge.totals.sodium)} sodium
  </p>
  {#if sodiumDay(forge.totals.sodium) === 'over'}
    <p class="warn" role="note">
      <strong>Sodium is over the daily limit:</strong> {formatMg(forge.totals.sodium)} of {formatMg(SODIUM.dailyMax)}.
    </p>
  {/if}
</div>

<div class="field">
  <label for="food-search">Find a food</label>
  <input id="food-search" type="search" autocomplete="off" enterkeyhint="search" bind:value={query} />
</div>
<button type="button" onclick={() => (open = { kind: 'scan' })}>Scan a barcode</button>

{#if term}
  <section aria-labelledby="matches-heading" class="stack">
    <h2 id="matches-heading" class="sr-only">Matching foods</h2>
    {#if matches.length > 0}
      {@render foodList(matches)}
    {:else}
      <p>No food called "{query.trim()}" yet.</p>
    {/if}
    <button type="button" onclick={() => (open = { kind: 'form', name: query.trim() })}>
      Add "{query.trim()}" as your own food
    </button>
  </section>
{:else}
  {#if suggestions.length > 0 && forge.remaining !== null}
    <section class="card" aria-labelledby="gap-heading">
      <h2 id="gap-heading">Close the gap</h2>
      <p class="muted">Any one of these covers the {Math.ceil(forge.remaining)}&nbsp;g you still need.</p>
      <ul class="list">
        {#each suggestions as suggestion (suggestion.food.id)}
          <li>
            <button
              type="button"
              class="row"
              onclick={() => (open = { kind: 'log', food: suggestion.food, grams: suggestion.grams })}
            >
              <span>{suggestion.food.name}</span>
              <span class="amount">{suggestion.grams} g</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="card" aria-labelledby="logged-heading">
    <h2 id="logged-heading">Logged today</h2>
    {#if forge.day.entries.length === 0}
      <p class="muted">Nothing yet. Pick a food below to log it.</p>
    {:else}
      <ul class="list">
        {#each forge.day.entries as entry (entry.id)}
          <li>
            <button type="button" class="row" onclick={() => (open = { kind: 'entry', entry })}>
              <span>{entry.name}<small>{oneDecimal(entry.grams)} g{entry.kcalPer100g !== null ? `, ${formatKcal(proteinGrams(entry.grams, entry.kcalPer100g))} kcal` : ''}</small></span>
              <span class="amount">{oneDecimal(proteinGrams(entry.grams, entry.proteinPer100g))} g protein</span>
            </button>
          </li>
        {/each}
      </ul>
      <button type="button" onclick={() => (open = { kind: 'saveMeal' })}>Save today as a meal</button>
    {/if}
  </section>

  {#if forge.meals.length > 0}
    <section aria-labelledby="meals-heading">
      <h2 id="meals-heading">Saved meals</h2>
      <ul class="list">
        {#each forge.meals as meal (meal.id)}
          <li>
            <button type="button" class="row" onclick={() => (open = { kind: 'meal', mealId: meal.id })}>
              <span>{meal.name}<small>{meal.items.length} foods, {formatKcal(totals(meal.items).kcal)} kcal</small></span>
              <span class="amount">{oneDecimal(totalProtein(meal.items))} g protein</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if favorites.length > 0}
    <section aria-labelledby="favorites-heading">
      <h2 id="favorites-heading">Favorites</h2>
      {@render foodList(favorites)}
    </section>
  {/if}

  {#if recent.length > 0}
    <section aria-labelledby="recent-heading">
      <h2 id="recent-heading">Recent</h2>
      {@render foodList(recent)}
    </section>
  {/if}

  <section aria-labelledby="all-heading" class="stack">
    <div class="heading-row">
      <h2 id="all-heading">All foods</h2>
      <button type="button" onclick={() => (open = { kind: 'form' })}>Add your own food</button>
    </div>
    {#if forge.foods.length === 0}
      <p class="muted">No foods yet. Add your own to start logging.</p>
    {:else}
      <p class="muted">Starter foods use typical values. Open one and choose Edit food to match your labels.</p>
      {@render foodList(forge.foods)}
    {/if}
  </section>
{/if}

{/if}

{#if open?.kind === 'log'}
  <FoodLogSheet
    {data}
    {forge}
    target={{ food: open.food, grams: open.grams }}
    onclose={() => (open = null)}
    onedit={(food) => (open = { kind: 'form', food })}
  />
{:else if open?.kind === 'entry'}
  <FoodLogSheet
    {data}
    {forge}
    target={{ entry: open.entry }}
    onclose={() => (open = null)}
    onedit={() => {}}
  />
{:else if open?.kind === 'meal'}
  <MealSheet {data} {forge} mealId={open.mealId} onclose={() => (open = null)} />
{:else if open?.kind === 'saveMeal'}
  <SaveMealSheet {data} {forge} onclose={() => (open = null)} />
{:else if open?.kind === 'scan'}
  <BarcodeScanSheet oncode={scanned} onclose={() => (open = null)} />
{:else if open?.kind === 'form'}
  <FoodFormSheet
    {data}
    food={open.food}
    initialName={open.name}
    barcode={open.barcode}
    onclose={() => (open = null)}
    onsaved={saved}
  />
{/if}

<style>
  .views {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: -8px;
  }

  .views button {
    border-color: var(--border);
    font-weight: 400;
  }

  .views button[aria-pressed='true'] {
    border: 2px solid var(--text);
    font-weight: 700;
  }

  .warn {
    margin-top: 8px;
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
  }

  .summary .figure {
    color: var(--accent);
    font-size: 2rem;
  }

  .heading-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  section > h2 + :global(.list) {
    margin-top: 8px;
  }
</style>
