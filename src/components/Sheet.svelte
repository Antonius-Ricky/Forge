<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();

  const id = $props.id();
  let dialog: HTMLDialogElement;

  $effect(() => {
    dialog.showModal();
  });

  function closeOnBackdrop(event: MouseEvent) {
    if (event.target === dialog) dialog.close();
  }
</script>

<!-- Escape closes a modal dialog natively; the click handler only adds tap-outside-to-close. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-labelledby="{id}-title" {onclose} onclick={closeOnBackdrop}>
  <div class="inner">
    <header>
      <h2 id="{id}-title">{title}</h2>
      <button type="button" onclick={() => dialog.close()}>Close</button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  /*
   * Every pop-up is frosted glass: the page shows through, blurred, under a dark tint strong enough
   * that text keeps its contrast even over the orange buttons behind it. Inside, the app's two surface
   * colours turn see-through too, so cards, tiles, fields and buttons pick up the glass on their own.
   */
  dialog {
    --bg: rgb(17 16 14 / 0.42);
    --card: rgb(30 25 22 / 0.42);
    --border: rgb(255 244 236 / 0.14);
    width: min(100% - 24px, 520px);
    max-height: calc(100dvh - 48px);
    /* Kept near the top so the iPhone keyboard never covers the fields. */
    margin: max(16px, env(safe-area-inset-top)) auto auto;
    padding: 0;
    border: 1px solid rgb(255 244 236 / 0.18);
    border-radius: var(--radius);
    background:
      linear-gradient(160deg, rgb(255 244 236 / 0.06), rgb(255 244 236 / 0.01) 45%),
      rgb(30 25 22 / 0.72);
    box-shadow:
      0 24px 60px rgb(0 0 0 / 0.5),
      inset 0 1px 0 rgb(255 244 236 / 0.14);
    color: var(--text);
    -webkit-backdrop-filter: blur(22px) saturate(150%);
    backdrop-filter: blur(22px) saturate(150%);
    /* Scrolls without a visible bar, so the frosted edge stays clean. */
    scrollbar-width: none;
  }

  dialog::-webkit-scrollbar {
    display: none;
  }

  dialog::backdrop {
    background: rgb(10 7 6 / 0.35);
  }

  /* Softer edges than on the page, still at least 3:1 against the glass so every field and button shows. */
  dialog :global(:is(input:not([type='radio']):not([type='checkbox']):not([type='file']), select, button:not(.primary), .choice)) {
    border-color: rgb(255 244 236 / 0.4);
  }

  dialog :global(button:not(.primary):not(:disabled):hover) {
    border-color: var(--accent);
  }

  dialog :global(.choice:has(input:checked)) {
    border-color: var(--text);
    background: rgb(255 244 236 / 0.1);
  }

  /* Native dropdown lists can't be see-through, so their options get a solid colour. */
  dialog :global(option) {
    background: #1e1916;
    color: var(--text);
  }

  .inner {
    display: grid;
    gap: 16px;
    padding: 20px;
  }

  header {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 12px;
  }

  h2 {
    overflow-wrap: anywhere;
  }
</style>
