<script lang="ts">
  import { untrack } from 'svelte';
  import { lookupBarcode, type Lookup } from '../lib/barcode/barcode';
  import { oneDecimal, per100gFromServing } from '../lib/calc/protein';
  import { LIMITS, readName, readNumber } from '../lib/calc/validate';
  import type { Food, ForgeData } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let {
    data,
    food,
    initialName = '',
    barcode = null,
    onclose,
    onsaved,
  }: {
    data: ForgeData;
    food?: Food;
    initialName?: string;
    /** A scanned or typed barcode for a new food: looked up on Open Food Facts and saved with it. */
    barcode?: string | null;
    onclose: () => void;
    onsaved: (food: Food, isNew: boolean) => void;
  } = $props();

  const id = $props.id();
  // The form starts from these values once and must not reset while you type.
  const original = untrack(() => food);
  const code = untrack(() => (original ? original.barcode : barcode));
  let nameText = $state(untrack(() => original?.name ?? initialName));
  let proteinText = $state(original ? String(original.proteinPer100g) : '');
  let tried = $state(false);
  let confirmingDelete = $state(false);
  let lookup = $state<Lookup | 'looking' | null>(null);

  // Indonesian labels usually list protein per serving (takaran saji) instead of per 100 g.
  let perServing = $state(false);
  let servingText = $state('');
  let servingProteinText = $state('');

  const name = $derived(readName(nameText));
  const serving = $derived(readNumber(servingText, LIMITS.grams));
  const servingProtein = $derived(readNumber(servingProteinText, LIMITS.grams));
  const fromServing = $derived(
    serving !== null && servingProtein !== null && servingProtein <= serving
      ? per100gFromServing(servingProtein, serving)
      : null,
  );
  const protein = $derived(perServing ? fromServing : readNumber(proteinText, LIMITS.proteinPer100g));

  const LOOKUP_NOTES: Record<Lookup['status'], string> = {
    found: 'Found on Open Food Facts. Check the name and protein against the label before saving: their values can be wrong.',
    missing: "Open Food Facts doesn't list this barcode. Add the food from its label; Forge remembers the barcode for next time.",
    offline: "You're offline, so Forge can't look this barcode up. Add the food from its label; Forge remembers the barcode for next time.",
    failed: "Open Food Facts didn't answer. Add the food from its label, or close this and scan again later.",
  };
  const note = $derived.by(() => {
    if (lookup === null) return '';
    if (lookup === 'looking') return 'Looking up this barcode on Open Food Facts.';
    if (lookup.status === 'found' && lookup.proteinPer100g === null) {
      return 'Found on Open Food Facts, but without a protein value. Copy it from the label.';
    }
    return LOOKUP_NOTES[lookup.status];
  });

  $effect(() => {
    if (original || !code) return;
    let cancelled = false;
    lookup = 'looking';
    lookupBarcode(code).then((result) => {
      if (cancelled) return;
      lookup = result;
      if (result.status !== 'found') return;
      // Never overwrite what you already typed while the lookup ran.
      if (result.name && nameText.trim() === '') nameText = result.name;
      if (result.proteinPer100g !== null && proteinText.trim() === '') proteinText = String(result.proteinPer100g);
    });
    return () => {
      cancelled = true;
    };
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (name === null || protein === null) return;
    const fields = { name, proteinPer100g: protein };
    const savedId = data.saveFood(fields, original?.id, code);
    const saved = original
      ? { ...original, ...fields }
      : { id: savedId, ...fields, favorite: false, lastUsed: null, barcode: code };
    onsaved(saved, !original);
  }

  function remove() {
    if (original) data.deleteFood(original.id);
    onclose();
  }
</script>

<Sheet title={original ? 'Edit food' : code ? 'Add scanned food' : 'Add your own food'} {onclose}>
  <form class="stack" novalidate onsubmit={submit}>
    {#if code}
      <p class="muted">Barcode {code}</p>
    {/if}
    {#if note}
      <p class="note" role="status">{note}</p>
    {/if}

    <div class="field">
      <label for="{id}-name">Name</label>
      <input
        id="{id}-name"
        autocomplete="off"
        maxlength={LIMITS.nameLength}
        aria-invalid={tried && name === null}
        aria-describedby={tried && name === null ? `${id}-name-error` : undefined}
        bind:value={nameText}
      />
      {#if tried && name === null}
        <p id="{id}-name-error" class="error">Enter a name of up to 60 characters.</p>
      {/if}
    </div>

    <fieldset>
      <legend>The label shows protein</legend>
      <div class="choices">
        <label class="choice"><input type="radio" name="{id}-mode" value={false} bind:group={perServing} /> Per 100 g</label>
        <label class="choice"><input type="radio" name="{id}-mode" value={true} bind:group={perServing} /> Per serving</label>
      </div>
    </fieldset>

    {#if !perServing}
      <div class="field">
        <label for="{id}-protein">Protein per 100 g</label>
        <input
          id="{id}-protein"
          inputmode="decimal"
          autocomplete="off"
          aria-invalid={tried && protein === null}
          aria-describedby="{id}-protein-help"
          bind:value={proteinText}
        />
        <p id="{id}-protein-help" class:error={tried && protein === null} class:muted={!tried || protein !== null}>
          From the label's "per 100 g" column, between 0 and 100.
        </p>
      </div>
    {:else}
      <div class="pair">
        <div class="field">
          <label for="{id}-serving">Serving size in g</label>
          <input id="{id}-serving" inputmode="decimal" autocomplete="off" aria-invalid={tried && protein === null} bind:value={servingText} />
        </div>
        <div class="field">
          <label for="{id}-serving-protein">Protein per serving in g</label>
          <input id="{id}-serving-protein" inputmode="decimal" autocomplete="off" aria-invalid={tried && protein === null} bind:value={servingProteinText} />
        </div>
      </div>
      <p role="status" class:error={tried && protein === null} class:muted={!tried || protein !== null}>
        {#if fromServing !== null}
          That is {oneDecimal(fromServing)}&nbsp;g protein per 100&nbsp;g.
        {:else}
          From "Takaran saji" (serving size) and "Protein" on the label. Protein can't be more than the serving.
        {/if}
      </p>
    {/if}

    <button type="submit" class="primary">{original ? 'Save food' : 'Add food'}</button>

    {#if original && !confirmingDelete}
      <button type="button" onclick={() => (confirmingDelete = true)}>Delete food</button>
    {:else if original}
      <div class="card confirm" role="alert">
        <p>Delete {original.name}? Days you already logged keep their numbers.</p>
        <button type="button" onclick={remove}>Delete for good</button>
        <button type="button" onclick={() => (confirmingDelete = false)}>Keep it</button>
      </div>
    {/if}
  </form>
</Sheet>

<style>
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: 12px;
  }

  .note {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg);
  }

  .confirm {
    background: var(--bg);
  }

  .confirm p {
    overflow-wrap: anywhere;
  }
</style>
