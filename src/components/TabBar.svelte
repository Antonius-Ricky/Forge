<script lang="ts" module>
  export const TABS = ['Today', 'Food', 'Workout', 'Progress'] as const;
  export type Tab = (typeof TABS)[number];
</script>

<script lang="ts">
  let {
    current,
    onselect,
    onquick,
  }: { current: Tab; onselect: (tab: Tab) => void; onquick: () => void } = $props();

  // Simple filled glyphs drawn for Forge: a house, a bowl, a dumbbell and a rising bar chart.
  const ICONS: Record<Tab, { fill: string; line?: string }> = {
    Today: { fill: 'M12 3 3 10.2V21h6.5v-6h5v6H21V10.2Z' },
    Food: { fill: 'M3 11h18a9 9 0 0 1-6 8.5V21H9v-1.5A9 9 0 0 1 3 11Z', line: 'M9 3c0 2 2 2 2 4M13 3c0 2 2 2 2 4' },
    Workout: { fill: 'M2 10h2V7h3v10H4v-3H2Zm20 0h-2V7h-3v10h3v-3h2ZM8 11h8v2H8Z' },
    Progress: { fill: 'M3 21V14h4v7Zm7 0V9h4v12Zm7 0V4h4v17Z' },
  };
</script>

<nav aria-label="Main">
  {#each TABS as tab, i (tab)}
    {#if i === 2}
      <div class="center">
        <button type="button" class="add" onclick={onquick}>
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M10.5 4h3v6.5H20v3h-6.5V20h-3v-6.5H4v-3h6.5Z" /></svg>
          <span>Add</span>
        </button>
      </div>
    {/if}
    <button type="button" class="tab" aria-current={tab === current ? 'page' : undefined} onclick={() => onselect(tab)}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d={ICONS[tab].fill} />
        {#if ICONS[tab].line}<path class="line" d={ICONS[tab].line} />{/if}
      </svg>
      <span>{tab}</span>
    </button>
  {/each}
</nav>

<style>
  nav {
    position: fixed;
    inset: auto 0 0;
    z-index: 2;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    border-top: 1px solid var(--border);
    background: var(--card);
  }

  .tab {
    display: grid;
    min-width: 0;
    min-height: var(--tabbar-height);
    place-content: center;
    justify-items: center;
    gap: 2px;
    padding: 0 2px;
    border: 0;
    border-radius: 0;
    background: none;
    color: var(--muted);
    font-size: 0.75rem;
  }

  .tab:hover {
    color: var(--text);
  }

  .tab:focus-visible {
    outline-offset: -5px;
  }

  path {
    fill: currentColor;
  }

  path.line {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
  }

  /* The current tab gets the accent and a bar on top, so it reads without color too. */
  .tab[aria-current='page'] {
    box-shadow: inset 0 3px 0 var(--accent);
    color: var(--accent);
    font-weight: 700;
  }

  .center {
    display: grid;
    place-items: center;
  }

  /* The one raised control: quick logging from any tab. */
  .add {
    display: grid;
    width: 64px;
    height: 64px;
    margin-top: -22px;
    place-content: center;
    justify-items: center;
    gap: 0;
    padding: 0;
    border: 4px solid var(--bg);
    border-radius: 50%;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 0.7rem;
    font-weight: 700;
    line-height: 1;
  }

  .add:hover {
    border-color: var(--text);
  }

  .add:focus-visible {
    outline-color: var(--text);
  }
</style>
