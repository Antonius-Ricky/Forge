<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } =
    $props();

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
  dialog {
    width: min(100% - 24px, 520px);
    max-height: calc(100dvh - 48px);
    /* Kept near the top so the iPhone keyboard never covers the fields. */
    margin: max(16px, env(safe-area-inset-top)) auto auto;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--card);
    color: var(--text);
  }

  dialog::backdrop {
    background: rgb(10 7 6 / 0.8);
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
