<script lang="ts">
  import { formatKcal, type Nutrition } from '../lib/calc/nutrition';
  import { oneDecimal, proteinGrams } from '../lib/calc/protein';
  import { LIMITS, readNumber } from '../lib/calc/validate';
  import type { Food, FoodEntry, ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  type Target = { food: Food; grams?: number } | { entry: FoodEntry };

  let {
    data,
    forge,
    target,
    onclose,
    onedit,
  }: {
    data: ForgeData;
    forge: ForgeState;
    target: Target;
    onclose: () => void;
    onedit: (food: Food) => void;
  } = $props();

  const id = $props.id();
  const entry = $derived('entry' in target ? target.entry : null);
  // The live copy, so the favorite button reflects changes made while the sheet is open.
  const food = $derived(
    'food' in target ? (forge.foods.find((f) => f.id === target.food.id) ?? target.food) : null,
  );
  const name = $derived(entry?.name ?? food?.name ?? '');
  const per100g = $derived(entry?.proteinPer100g ?? food?.proteinPer100g ?? 0);
  const values = $derived<Nutrition | null>(entry ?? food);
  const per100Line = $derived(
    [
      `${oneDecimal(per100g)} g protein`,
      values?.kcalPer100g != null ? `${formatKcal(values.kcalPer100g)} kcal` : null,
      values?.carbsPer100g != null ? `${oneDecimal(values.carbsPer100g)} g carbs` : null,
      values?.fatPer100g != null ? `${oneDecimal(values.fatPer100g)} g fat` : null,
    ]
      .filter(Boolean)
      .join(', ') + ' per 100 g',
  );
  const extras = (grams: number) =>
    [
      values?.kcalPer100g != null ? `${formatKcal(proteinGrams(grams, values.kcalPer100g))} kcal` : null,
      values?.carbsPer100g != null ? `${oneDecimal(proteinGrams(grams, values.carbsPer100g))} g carbs` : null,
      values?.fatPer100g != null ? `${oneDecimal(proteinGrams(grams, values.fatPer100g))} g fat` : null,
    ]
      .filter(Boolean)
      .join(', ');

  function initialGrams(): string {
    if ('entry' in target) return String(target.entry.grams);
    return target.grams ? String(target.grams) : '';
  }

  let gramsText = $state(initialGrams());
  let tried = $state(false);
  const grams = $derived(readNumber(gramsText, LIMITS.grams));
  const showError = $derived(tried && grams === null);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (grams === null) return;
    if (entry) data.updateEntry(entry.id, grams);
    else if (food) data.logFood(food, grams);
    onclose();
  }

  function remove() {
    if (entry) data.removeEntry(entry.id);
    onclose();
  }
</script>

<Sheet title={name} {onclose}>
  <form class="stack" novalidate onsubmit={submit}>
    <p class="muted">{per100Line}</p>

    <div class="field">
      <label for="{id}-grams">Grams</label>
      <input
        id="{id}-grams"
        inputmode="decimal"
        autocomplete="off"
        enterkeyhint="done"
        aria-invalid={showError}
        aria-describedby="{id}-result"
        bind:value={gramsText}
      />
    </div>

    <p id="{id}-result" aria-live="polite">
      {#if grams !== null}
        <span class="figure result">{oneDecimal(proteinGrams(grams, per100g))} g</span>
        <span class="muted">protein</span>
        {#if extras(grams)}<span class="extras">{extras(grams)}</span>{/if}
      {:else if showError}
        <span class="error">Enter a weight from 1 to 2000 g.</span>
      {:else}
        <span class="muted">Type the grams to see the protein.</span>
      {/if}
    </p>

    <button type="submit" class="primary">{entry ? 'Save change' : 'Add to today'}</button>

    {#if entry}
      <button type="button" onclick={remove}>Remove from today</button>
    {:else if food}
      <div class="pair">
        <button type="button" onclick={() => data.toggleFavorite(food)}>
          {food.favorite ? 'Remove from favorites' : 'Add to favorites'}
        </button>
        <button type="button" onclick={() => onedit(food)}>Edit food</button>
      </div>
    {/if}
  </form>
</Sheet>

<style>
  .result {
    color: var(--accent);
    font-size: 3rem;
  }

  .extras {
    display: block;
    font-weight: 600;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
  }
</style>
