<script lang="ts">
  import { formatKcal, formatMg, totals } from '../lib/calc/nutrition';
  import { oneDecimal, proteinGrams, totalProtein } from '../lib/calc/protein';
  import type { ForgeData, ForgeState, Meal } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    mealId,
    onclose,
  }: { data: ForgeData; forge: ForgeState; mealId: string; onclose: () => void } = $props();

  const meal = $derived<Meal | undefined>(forge.meals.find((m) => m.id === mealId));
  let confirmingDelete = $state(false);

  function logAll() {
    if (meal) data.logMeal(meal);
    onclose();
  }

  function remove() {
    data.deleteMeal(mealId);
    onclose();
  }
</script>

<Sheet title={meal?.name ?? 'Meal'} {onclose}>
  {#if !meal}
    <p class="muted">This meal was deleted.</p>
  {:else}
    <p><span class="figure total">{oneDecimal(totalProtein(meal.items))} g</span> <span class="muted">protein</span></p>
    <p class="muted">
      {formatKcal(totals(meal.items).kcal)} kcal, {Math.round(totals(meal.items).carbs)} g carbs, {Math.round(totals(meal.items).fat)} g fat, {formatMg(totals(meal.items).sodium)} sodium
    </p>
    {#if meal.items.length === 0}
      <p class="muted">This meal has no foods left.</p>
    {:else}
      <ul class="list">
        {#each meal.items as item, index (index)}
          <li class="item">
            <span>{item.name}<small>{oneDecimal(item.grams)} g, {oneDecimal(proteinGrams(item.grams, item.proteinPer100g))} g protein</small></span>
            <button type="button" aria-label="Remove {item.name} from this meal" onclick={() => data.removeMealItem(meal, index)}>
              Remove
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <button type="button" class="primary" disabled={meal.items.length === 0} onclick={logAll}>Add all to today</button>
    {#if !confirmingDelete}
      <button type="button" onclick={() => (confirmingDelete = true)}>Delete meal</button>
    {:else}
      <div class="card confirm" role="alert">
        <p>Delete {meal.name}? Days you already logged keep their numbers.</p>
        <button type="button" onclick={remove}>Delete for good</button>
        <button type="button" onclick={() => (confirmingDelete = false)}>Keep it</button>
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .total {
    color: var(--accent);
    font-size: 2.5rem;
  }

  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0;
  }

  .item small {
    display: block;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .item span {
    overflow-wrap: anywhere;
  }

  .confirm {
    background: var(--bg);
  }
</style>
