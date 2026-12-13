<script lang="ts">
  import { formatKcal, formatMg, SODIUM, sodiumLevel, type Nutrition } from '../lib/calc/nutrition';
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
      values?.sodiumPer100g != null ? `${formatMg(values.sodiumPer100g)} sodium` : null,
    ]
      .filter(Boolean)
      .join(', ') + ' per 100 g',
  );
  const extras = (grams: number) =>
    [
      values?.kcalPer100g != null ? `${formatKcal(proteinGrams(grams, values.kcalPer100g))} kcal` : null,
      values?.carbsPer100g != null ? `${oneDecimal(proteinGrams(grams, values.carbsPer100g))} g carbs` : null,
      values?.fatPer100g != null ? `${oneDecimal(proteinGrams(grams, values.fatPer100g))} g fat` : null,
      values?.sodiumPer100g != null ? `${formatMg(proteinGrams(grams, values.sodiumPer100g))} sodium` : null,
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

  const salty = $derived(values?.sodiumPer100g != null && sodiumLevel(values.sodiumPer100g) === 'high');
  // Today's sodium if this portion is saved; an edited entry replaces its old amount.
  const sodiumAfter = $derived.by(() => {
    if (grams === null || values?.sodiumPer100g == null) return null;
    const before = entry ? proteinGrams(entry.grams, values.sodiumPer100g) : 0;
    return forge.totals.sodium - before + proteinGrams(grams, values.sodiumPer100g);
  });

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

    {#if salty || (sodiumAfter !== null && sodiumAfter > SODIUM.dailyMax)}
      <div class="alert" role="status">
        {#if salty}
          <p><strong>High in sodium.</strong> {formatMg(values!.sodiumPer100g!)} per 100 g, over the {SODIUM.highPer100g} mg mark for salty food.</p>
        {/if}
        {#if sodiumAfter !== null && sodiumAfter > SODIUM.dailyMax}
          <p>
            <strong>Over the daily limit.</strong> This takes today to {formatMg(sodiumAfter)} of sodium, above
            {formatMg(SODIUM.dailyMax)}. A smaller portion, or less salty food for the rest of the day, keeps you under.
          </p>
        {/if}
      </div>
    {/if}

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

  .alert {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: var(--glow);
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
