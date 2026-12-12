<script lang="ts" module>
  import type { Point } from '../lib/calc/progress';

  export interface Series {
    label: string;
    points: Point[];
    /** "line" is the series the chart is about (accent); "dots" is raw data shown quietly behind it. */
    mark: 'line' | 'dots';
    /** Marks every point of a line, for sparse data such as gym sessions. */
    markers?: boolean;
  }
</script>

<script lang="ts">
  import { addDays } from '../lib/calc/dates';
  import { niceTicks, shortDate } from '../lib/calc/progress';
  import { daysBetween, formatKg } from '../lib/calc/training';

  let {
    series,
    from,
    to,
    unit,
    label,
  }: { series: Series[]; from: string; to: string; unit: string; label: string } = $props();

  const HEIGHT = 168;
  const AXIS = 28;
  const LEFT = 40;
  const RIGHT = 12;
  const TOP = 10;

  let width = $state(320);
  let chosen = $state<string | null>(null);

  const dates = $derived(
    [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))]
      .filter((date) => date >= from && date <= to)
      .sort(),
  );
  const shown = $derived(
    series.map((s) => ({ ...s, points: s.points.filter((p) => p.date >= from && p.date <= to) })),
  );
  const values = $derived(shown.flatMap((s) => s.points.map((p) => p.value)));
  const ticks = $derived(values.length ? niceTicks(Math.min(...values), Math.max(...values)) : []);
  const low = $derived(ticks[0] ?? 0);
  const high = $derived(ticks.at(-1) ?? 1);
  const span = $derived(Math.max(1, daysBetween(from, to)));
  const plotWidth = $derived(Math.max(40, width - LEFT - RIGHT));

  /** Axis ticks of 10,000 and up read as 15K; the readout keeps full numbers with separators. */
  const tickText = (value: number) => (Math.abs(high) >= 10_000 ? `${Math.round(value / 100) / 10}K` : formatKg(value));
  const fullText = (value: number) => (Math.abs(value) >= 10_000 ? Math.round(value).toLocaleString() : formatKg(value));

  const x = (date: string) => LEFT + (daysBetween(from, date) / span) * plotWidth;
  const y = (value: number) => TOP + (1 - (value - low) / (high - low || 1)) * HEIGHT;

  // The latest date is selected until the reader picks another.
  const selected = $derived(chosen && dates.includes(chosen) ? chosen : (dates.at(-1) ?? null));
  const index = $derived(selected ? dates.indexOf(selected) : 0);
  const readout = $derived(
    selected
      ? shown.flatMap((s) => {
          const point = s.points.find((p) => p.date === selected);
          return point ? [{ label: s.label, mark: s.mark, value: point.value }] : [];
        })
      : [],
  );
  const valueText = $derived(
    selected
      ? `${shortDate(selected)}: ${readout.map((r) => `${r.label} ${fullText(r.value)} ${unit}`).join(', ')}`
      : 'No data',
  );
  const middle = $derived(daysBetween(from, to) >= 6 ? addDays(from, Math.round(daysBetween(from, to) / 2)) : null);

  function path(points: Point[]): string {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  }

  function pick(event: PointerEvent) {
    if (dates.length === 0) return;
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const at = event.clientX - box.left;
    let best = dates[0];
    for (const date of dates) {
      if (Math.abs(x(date) - at) < Math.abs(x(best) - at)) best = date;
    }
    chosen = best;
  }

  function key(event: KeyboardEvent) {
    const last = dates.length - 1;
    const next =
      event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? index - 1
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? index + 1
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : null;
    if (next === null || last < 0) return;
    event.preventDefault();
    chosen = dates[Math.max(0, Math.min(last, next))];
  }
</script>

<div class="chart">
  {#if series.length > 1}
    <ul class="legend">
      {#each series as s (s.label)}
        <li><svg width="18" height="10" aria-hidden="true">
          {#if s.mark === 'line'}<line x1="1" y1="5" x2="17" y2="5" class="line" />{:else}<circle cx="9" cy="5" r="4" class="dot" />{/if}
        </svg>{s.label}</li>
      {/each}
    </ul>
  {/if}

  <div class="readout" aria-hidden="true">
    {#if selected}
      <span class="when">{shortDate(selected)}</span>
      {#each readout as r (r.label)}
        <span class="value"><svg width="14" height="10" aria-hidden="true">
          {#if r.mark === 'line'}<line x1="1" y1="5" x2="13" y2="5" class="line" />{:else}<circle cx="7" cy="5" r="4" class="dot" />{/if}
        </svg><strong>{fullText(r.value)}&nbsp;{unit}</strong>{#if series.length > 1}<span class="muted"> {r.label}</span>{/if}</span>
      {/each}
    {/if}
  </div>

  <div
    class="plot"
    role="slider"
    tabindex="0"
    aria-label="{label}. Use the arrow keys to move between dates."
    aria-valuemin={0}
    aria-valuemax={Math.max(0, dates.length - 1)}
    aria-valuenow={index}
    aria-valuetext={valueText}
    onkeydown={key}
    bind:clientWidth={width}
  >
    <svg
      width={width}
      height={HEIGHT + TOP + AXIS}
      aria-hidden="true"
      onpointermove={pick}
      onpointerdown={pick}
    >
      {#each ticks as tick (tick)}
        <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} class="grid" />
        <text x={LEFT - 8} y={y(tick)} dy="0.32em" text-anchor="end">{tickText(tick)}</text>
      {/each}

      <text x={LEFT} y={HEIGHT + TOP + 20}>{shortDate(from)}</text>
      {#if middle}<text x={x(middle)} y={HEIGHT + TOP + 20} text-anchor="middle">{shortDate(middle)}</text>{/if}
      <text x={width - RIGHT} y={HEIGHT + TOP + 20} text-anchor="end">{shortDate(to)}</text>

      {#if selected}
        <line x1={x(selected)} x2={x(selected)} y1={TOP} y2={TOP + HEIGHT} class="cross" />
      {/if}

      {#each shown.filter((s) => s.mark === 'dots') as s (s.label)}
        {#each s.points as p (p.date)}
          <circle cx={x(p.date)} cy={y(p.value)} r={p.date === selected ? 6 : 4} class="dot ring" />
        {/each}
      {/each}

      {#each shown.filter((s) => s.mark === 'line') as s (s.label)}
        {#if s.points.length > 1}<path d={path(s.points)} class="line" />{/if}
        {#each s.points as p, i (p.date)}
          {#if s.markers || i === s.points.length - 1 || s.points.length === 1 || p.date === selected}
            <circle cx={x(p.date)} cy={y(p.value)} r={p.date === selected ? 6 : 4} class="end ring" />
          {/if}
        {/each}
      {/each}
    </svg>
  </div>
</div>

<style>
  .chart {
    display: grid;
    gap: 8px;
    min-width: 0;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.875rem;
  }

  .legend li,
  .value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .readout {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 16px;
    min-height: 1.5em;
  }

  .when {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .plot {
    min-width: 0;
    border-radius: 8px;
    /* Vertical swipes still scroll the page; sideways drags move the crosshair. */
    touch-action: pan-y;
    cursor: crosshair;
  }

  .plot:focus-visible {
    outline-offset: 2px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  text {
    fill: var(--muted);
    font: 400 12px 'Inter', system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  .grid {
    stroke: var(--border);
    stroke-width: 1;
  }

  .cross {
    stroke: var(--muted);
    stroke-width: 1;
  }

  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .dot {
    fill: var(--muted);
  }

  .end {
    fill: var(--accent);
  }

  .ring {
    stroke: var(--card);
    stroke-width: 2;
  }
</style>
