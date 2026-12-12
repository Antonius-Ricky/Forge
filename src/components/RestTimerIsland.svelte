<script lang="ts">
  import { addRest, dismissFinished, remainingSeconds, rest, stopRest } from '../lib/device/restTimer.svelte';

  const left = $derived.by(() => {
    void rest.now;
    return remainingSeconds();
  });
  const clock = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
</script>

{#if rest.endsAt}
  <div class="island" role="timer" aria-label="Rest timer">
    <p><span class="label">Rest</span> <span class="figure clock">{clock}</span></p>
    <div class="actions">
      <button type="button" aria-label="Add 15 seconds" onclick={() => addRest(15)}>+15 s</button>
      <button type="button" onclick={stopRest}>Skip</button>
    </div>
  </div>
{:else if rest.finished}
  <div class="island done" role="alert">
    <p><span class="figure">Rest over.</span> Next set.</p>
    <button type="button" onclick={dismissFinished}>OK</button>
  </div>
{/if}

<style>
  .island {
    position: sticky;
    top: max(8px, env(safe-area-inset-top));
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 8px 8px 20px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--bg);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.5);
  }

  .label {
    color: var(--muted);
    font-weight: 600;
  }

  .clock {
    font-size: 2rem;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    gap: 8px;
  }

  .island button {
    border-radius: 999px;
    padding: 0 16px;
  }

  .done {
    border-color: var(--accent);
  }

  .done .figure {
    color: var(--accent);
    font-size: 1.5rem;
  }

  @media (prefers-reduced-motion: no-preference) {
    .done {
      animation: flash 0.5s ease-out 3;
    }
  }

  @keyframes flash {
    from {
      box-shadow: 0 0 0 8px var(--accent);
    }
    to {
      box-shadow: 0 0 0 0 transparent;
    }
  }
</style>
