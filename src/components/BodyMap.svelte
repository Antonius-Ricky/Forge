<script lang="ts" module>
  /** Sets this week to one of four orange steps; 10 to 20 is the usual target range. */
  export const BINS = [
    { min: 1, label: '1 to 4 sets', color: '#82461F' },
    { min: 5, label: '5 to 9', color: '#C25E14' },
    { min: 10, label: '10 to 20', color: '#FF7A1A' },
    { min: 21, label: 'Over 20', color: '#FFB27A' },
  ] as const;

  export function binColor(sets: number): string | null {
    const bin = [...BINS].reverse().find((b) => sets >= b.min);
    return bin ? bin.color : null;
  }

  /** Muscles cool down like worked metal: glowing while tired, dim while recovering. */
  export const RECOVERY_COLORS = {
    tired: '#FF7A1A',
    recovering: '#9A4A16',
    ready: '#4A3D36',
  } as const;

  export interface LegendItem {
    label: string;
    color: string;
  }
</script>

<script lang="ts">
  import type { Muscle } from '../lib/calc/muscles';
  // Anatomical drawing from react-native-body-highlighter (MIT); see src/lib/seed/bodyMap.LICENSE.txt.
  import body from '../lib/seed/bodyMap.json';

  let {
    colors,
    legend,
    label,
    blank = 'None',
  }: {
    colors: Partial<Record<Muscle, string | null>>;
    legend: readonly LegendItem[];
    label: string;
    /** Legend text for muscles without a colour; empty hides it. */
    blank?: string;
  } = $props();

  type Shape = { muscle: string | null; d: string };
  const views: { key: 'front' | 'back'; label: string; viewBox: string; shapes: Shape[]; outline: string }[] = [
    { key: 'front', label: 'Front', viewBox: '0 150 724 1215', shapes: body.front, outline: body.outline.front },
    { key: 'back', label: 'Back', viewBox: '724 150 724 1215', shapes: body.back, outline: body.outline.back },
  ];
  const fill = (muscle: string | null) => (muscle ? (colors[muscle as Muscle] ?? null) : null);
</script>

<div class="map" role="img" aria-label={label}>
  {#each views as view (view.key)}
    <figure>
      <svg viewBox={view.viewBox} aria-hidden="true">
        {#each view.shapes as shape, i (i)}
          {@const color = fill(shape.muscle)}
          <path d={shape.d} class:part={!color} fill={color ?? undefined} />
        {/each}
        <path d={view.outline} class="outline" />
      </svg>
      <figcaption>{view.label}</figcaption>
    </figure>
  {/each}
</div>

<ul class="legend" aria-hidden="true">
  {#if blank}<li><span class="swatch none"></span>{blank}</li>{/if}
  {#each legend as item (item.label)}<li><span class="swatch" style:background={item.color}></span>{item.label}</li>{/each}
</ul>

<style>
  .map {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    max-width: 420px;
    margin: 0 auto;
    padding: 12px 8px 4px;
    border-radius: var(--radius);
    background: var(--bg);
  }

  figure {
    display: grid;
    gap: 4px;
    margin: 0;
    justify-items: center;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  /* Muscles are separated by thin gaps in the background colour, so each one reads on its own. */
  path {
    stroke: var(--bg);
    stroke-width: 1.6;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }

  path.part {
    fill: #2c2420;
  }

  path.outline {
    fill: none;
    stroke: #d9c8bc;
    stroke-width: 1.2;
  }

  figcaption {
    color: var(--muted);
    font-size: 0.8125rem;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .swatch {
    width: 12px;
    height: 12px;
    border-radius: 3px;
  }

  .swatch.none {
    border: 1px solid #6b5a50;
    background: #2c2420;
  }
</style>
