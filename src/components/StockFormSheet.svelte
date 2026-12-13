<script lang="ts">
  import { untrack } from 'svelte';
  import { shortDate } from '../lib/calc/progress';
  import { GROCERIES, groceryNamed, KIND_LABELS, PLACES, STOCK_LIMITS, UNITS, usualUseBy, type Grocery, type Place, type StockItem, type StockKind, type Unit } from '../lib/calc/stock';
  import { LIMITS, readName, readNumber } from '../lib/calc/validate';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import { prepareFoodPhoto } from '../lib/device/photos';
  import Sheet from './Sheet.svelte';

  let {
    data,
    forge,
    item,
    onclose,
    onsaved,
  }: { data: ForgeData; forge: ForgeState; item?: StockItem; onclose: () => void; onsaved: (id: string) => void } = $props();

  const id = $props.id();
  // The form starts from these values once and must not reset while you type.
  const original = untrack(() => item);
  const today = untrack(() => forge.today);

  let photo = $state<string | null>(original?.photo ?? null);
  let photoNote = $state('');
  let picker: HTMLInputElement;
  let nameText = $state(original?.name ?? '');
  let kind = $state<StockKind>(original?.kind ?? 'prep');
  let place = $state<Place>(original?.place ?? 'freezer');
  let amountText = $state(original ? String(original.amount) : '');
  let unit = $state<Unit>(original?.unit ?? 'portions');
  let gramsText = $state(original?.gramsEach ? String(original.gramsEach) : '');
  let foodId = $state(original?.foodId ?? '');
  let storedOn = $state(original?.storedOn ?? today);
  let useBy = $state(original?.useBy ?? '');
  let tried = $state(false);

  const name = $derived(readName(nameText));
  const amount = $derived(readNumber(amountText, { min: 0.1, max: STOCK_LIMITS.amount.max }));
  const gramsEach = $derived(gramsText.trim() === '' ? null : (readNumber(gramsText, STOCK_LIMITS.gramsEach) ?? undefined));
  const storedOk = $derived(/^\d{4}-\d{2}-\d{2}$/.test(storedOn) && storedOn <= today);
  const useByOk = $derived(useBy === '' || (/^\d{4}-\d{2}-\d{2}$/.test(useBy) && useBy >= storedOn));
  const usual = $derived(storedOk ? usualUseBy(kind, place, storedOn, nameText) : null);
  const grocery = $derived(kind === 'bought' ? groceryNamed(nameText) : null);

  /** Fills the form from a common grocery; the amount and dates stay yours to set. */
  function pick(g: Grocery) {
    nameText = g.name;
    unit = g.unit;
    place = g.place;
    gramsText = g.gramsEach ? String(g.gramsEach) : '';
    useBy = '';
  }

  const keepText = (g: Grocery) =>
    PLACES.filter((p) => g.keep[p.key])
      .map((p) => {
        const days = g.keep[p.key]!;
        const time = days >= 60 ? `${Math.round(days / 30)} months` : days >= 14 ? `${Math.round(days / 7)} weeks` : `${days} days`;
        return `${time} in the ${p.label.toLowerCase()}`;
      })
      .join(', ');
  const foods = $derived([...forge.foods].sort((a, b) => a.name.localeCompare(b.name)));

  async function picked(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    photoNote = 'Preparing the photo.';
    try {
      photo = await prepareFoodPhoto(file, STOCK_LIMITS.photoChars);
      photoNote = '';
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      photoNote =
        message === 'not-image' ? "That file isn't a photo. Pick a photo instead."
        : message === 'too-big' ? 'That photo is too large. Pick a smaller one.'
        : "That photo couldn't be read. Try another.";
    }
  }

  function chooseFood(event: Event) {
    foodId = (event.currentTarget as HTMLSelectElement).value;
    const food = forge.foods.find((f) => f.id === foodId);
    if (food && nameText.trim() === '') nameText = food.name;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (name === null || amount === null || gramsEach === undefined || !storedOk || !useByOk) return;
    const savedId = data.saveStockItem(
      {
        name,
        kind,
        place,
        amount,
        unit,
        storedOn,
        useBy: useBy || null,
        foodId: foodId || null,
        gramsEach: unit === 'g' ? null : gramsEach,
        photo,
      },
      original?.id,
    );
    onsaved(savedId);
  }
</script>

<Sheet title={original ? 'Edit stock item' : 'Add to my stock'} {onclose}>
  <form class="stack" novalidate onsubmit={submit}>
    <div class="photo">
      {#if photo}
        <img src={photo} alt="Photo of {nameText || 'this food'}" />
      {:else}
        <div class="empty" aria-hidden="true">No photo</div>
      {/if}
      <div class="photo-actions">
        <input bind:this={picker} class="sr-only" type="file" accept="image/*" tabindex="-1" aria-hidden="true" onchange={picked} />
        <button type="button" onclick={() => picker.click()}>{photo ? 'Change photo' : 'Take or choose a photo'}</button>
        {#if photo}<button type="button" onclick={() => (photo = null)}>Remove photo</button>{/if}
      </div>
    </div>
    {#if photoNote}<p class="muted" role="status">{photoNote}</p>{/if}

    <div class="field">
      <label for="{id}-name">Name</label>
      <input
        id="{id}-name"
        autocomplete="off"
        maxlength={LIMITS.nameLength}
        aria-invalid={tried && name === null}
        bind:value={nameText}
      />
      {#if tried && name === null}<p class="error">Enter a name of up to 60 characters.</p>{/if}
    </div>

    <fieldset>
      <legend>What is it?</legend>
      <div class="choices">
        <label class="choice"><input type="radio" name="{id}-kind" value="prep" bind:group={kind} /> {KIND_LABELS.prep}</label>
        <label class="choice"><input type="radio" name="{id}-kind" value="bought" bind:group={kind} /> {KIND_LABELS.bought}</label>
      </div>
      <p class="muted small">
        {kind === 'prep'
          ? 'Food you cooked ahead, counted in portions or boxes.'
          : 'Raw food from the shop, like chicken breast, vegetables and eggs.'}
      </p>
    </fieldset>

    {#if kind === 'bought' && !original}
      <div class="picks" role="group" aria-label="Quick pick">
        {#each GROCERIES as g (g.name)}
          <button type="button" class="pick" aria-pressed={grocery?.name === g.name} onclick={() => pick(g)}>{g.name}</button>
        {/each}
      </div>
    {/if}

    <fieldset>
      <legend>Where is it?</legend>
      <div class="choices three">
        {#each PLACES as option (option.key)}
          <label class="choice"><input type="radio" name="{id}-place" value={option.key} bind:group={place} /> {option.label}</label>
        {/each}
      </div>
    </fieldset>

    <div class="pair">
      <div class="field">
        <label for="{id}-amount">How much</label>
        <input id="{id}-amount" inputmode="decimal" autocomplete="off" aria-invalid={tried && amount === null} bind:value={amountText} />
      </div>
      <div class="field">
        <label for="{id}-unit">Counted in</label>
        <select id="{id}-unit" bind:value={unit}>
          {#each UNITS as option (option.key)}<option value={option.key}>{option.many}</option>{/each}
        </select>
      </div>
    </div>
    {#if tried && amount === null}<p class="error">Enter an amount above 0.</p>{/if}

    <div class="field">
      <label for="{id}-food">Log as (optional)</label>
      <select id="{id}-food" value={foodId} onchange={chooseFood}>
        <option value="">Don't log when eaten</option>
        {#each foods as food (food.id)}<option value={food.id}>{food.name}</option>{/each}
      </select>
      <p class="muted small">Pick one of your foods and eating from stock adds it to today's log, with its protein, calories and sodium.</p>
    </div>

    {#if foodId && unit !== 'g'}
      <div class="field">
        <label for="{id}-grams">Grams in one {unit === 'packs' ? 'pack' : 'portion'}</label>
        <input id="{id}-grams" inputmode="decimal" autocomplete="off" aria-invalid={tried && gramsEach === undefined} bind:value={gramsText} />
        {#if tried && gramsEach === undefined}<p class="error">Enter grams from 1 to 5000, or leave it empty.</p>{/if}
      </div>
    {/if}

    <div class="dates">
      <div class="field">
        <label for="{id}-stored">{kind === 'prep' ? 'Cooked on' : 'Bought on'}</label>
        <input id="{id}-stored" type="date" max={today} aria-invalid={tried && !storedOk} bind:value={storedOn} />
      </div>
      <div class="field">
        <label for="{id}-useby">Use by (optional)</label>
        <input id="{id}-useby" type="date" min={storedOn} aria-invalid={tried && !useByOk} bind:value={useBy} />
      </div>
    </div>
    {#if tried && !storedOk}<p class="error">Pick a date up to today.</p>{/if}
    {#if tried && !useByOk}<p class="error">The use-by date can't be before the day it was stored.</p>{/if}
    {#if usual && useBy !== usual}
      <button type="button" onclick={() => (useBy = usual)}>Use the usual date: {shortDate(usual)}</button>
      {#if kind === 'prep'}
        <p class="muted small">
          Home-cooked food keeps 3 to 4 days in the fridge and is best within about 3 months frozen (USDA advice).
        </p>
      {/if}
    {/if}
    {#if grocery}
      <p class="muted small">{grocery.name} keeps about {keepText(grocery)} (USDA FoodKeeper). A date on the pack comes first.</p>
    {:else if kind === 'bought'}
      <p class="muted small">Copy the date from the pack, if it has one.</p>
    {/if}

    <button type="submit" class="primary">{original ? 'Save changes' : 'Add to stock'}</button>
  </form>
</Sheet>

<style>
  .photo {
    display: grid;
    grid-template-columns: 112px 1fr;
    align-items: center;
    gap: 12px;
  }

  .photo img,
  .empty {
    width: 112px;
    height: 112px;
    border-radius: var(--radius);
    object-fit: cover;
  }

  .empty {
    display: grid;
    place-items: center;
    border: 1px dashed rgb(255 244 236 / 0.4);
    color: var(--muted);
    font-size: 0.875rem;
  }

  .photo-actions {
    display: grid;
    gap: 8px;
  }

  /* Three places don't fit one phone-width row with their radio buttons, so they wrap. */
  .three {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  }

  /* Date fields need more room than half a phone screen; they stack when it's narrow. */
  .dates {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    align-items: end;
    gap: 12px;
  }

  .pair .field,
  .dates .field {
    min-width: 0;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: end;
    gap: 12px;
  }

  .small {
    font-size: 0.875rem;
  }

  .picks {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .pick {
    min-height: 44px;
    padding: 0 14px;
    font-weight: 400;
  }

  .pick[aria-pressed='true'] {
    border: 2px solid var(--text);
    background: rgb(255 244 236 / 0.1);
    font-weight: 700;
  }
</style>
