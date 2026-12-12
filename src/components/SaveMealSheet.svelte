<script lang="ts">
  import { oneDecimal } from '../lib/calc/protein';
  import { LIMITS, readName } from '../lib/calc/validate';
  import type { ForgeData, ForgeState } from '../lib/data/forgeData';
  import Sheet from './Sheet.svelte';

  let { data, forge, onclose }: { data: ForgeData; forge: ForgeState; onclose: () => void } = $props();

  const id = $props.id();
  let nameText = $state('');
  let tried = $state(false);
  const name = $derived(readName(nameText));

  function save(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (name === null) return;
    data.saveMealFromToday(name);
    onclose();
  }
</script>

<Sheet title="Save as a meal" {onclose}>
  <form class="stack" novalidate onsubmit={save}>
    <p class="muted">
      Saves today's {forge.day.entries.length} foods ({oneDecimal(forge.eaten)} g protein) so you can log them again in one tap.
    </p>
    <div class="field">
      <label for="{id}-name">Meal name</label>
      <input
        id="{id}-name"
        autocomplete="off"
        maxlength={LIMITS.nameLength}
        aria-invalid={tried && name === null}
        aria-describedby={tried && name === null ? `${id}-error` : undefined}
        bind:value={nameText}
      />
      {#if tried && name === null}
        <p id="{id}-error" class="error">Enter a name of up to 60 characters.</p>
      {/if}
    </div>
    <button type="submit" class="primary">Save meal</button>
  </form>
</Sheet>
