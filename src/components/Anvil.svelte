<script lang="ts">
  /**
   * The Forge anvil drawn inline so it can move: lava drips stretch and drop, sparks rise off the
   * hot face, and the cracks breathe. Still when `live` is off or the phone asks for less motion.
   */
  let { width = 160, live = true }: { width?: number; live?: boolean } = $props();

  // IDs must be unique when more than one anvil is on the page.
  const uid = $props.id();
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  const DRIPS = [
    { d: 'M69.5 28C69.5 32 71.4 34 71.4 37.9A2.1 2.1 0 1 0 74.6 37.9C74.6 34 76.5 32 76.5 28Z', x: 73, y: 40, delay: 0.2 },
    { d: 'M91.5 28C91.5 34 93.7 40 93.7 49.6A2.4 2.4 0 1 0 97.3 49.6C97.3 40 99.5 34 99.5 28Z', x: 95.5, y: 52, delay: 1.4 },
    { d: 'M127.8 28C127.8 32 129.6 36 129.6 42A1.9 1.9 0 1 0 132.4 42C132.4 36 134.2 32 134.2 28Z', x: 131, y: 44, delay: 2.3 },
    { d: 'M173.9 28C173.9 30 175.3 31.5 175.3 34.4A1.6 1.6 0 1 0 177.7 34.4C177.7 31.5 179.1 30 179.1 28Z', x: 176.5, y: 36, delay: 0.8 },
    { d: 'M47.1 29.5C47.1 31.5 48.4 33 48.4 36.6A1.5 1.5 0 1 0 50.6 36.6C50.6 33 51.9 31.5 51.9 29.5Z', x: 49.5, y: 38, delay: 3.1 },
  ];
  // Sparks start on the hot face (y 26) and rise into the space above the anvil.
  const SPARKS = [
    { x: 58, r: 1.4, delay: 0, duration: 2.6, drift: -6 },
    { x: 78, r: 1.1, delay: 1.1, duration: 2.2, drift: 5 },
    { x: 96, r: 1.6, delay: 0.5, duration: 2.9, drift: -4 },
    { x: 108, r: 1.2, delay: 1.8, duration: 2.4, drift: 7 },
    { x: 122, r: 1.5, delay: 0.9, duration: 2.7, drift: -8 },
    { x: 140, r: 1.1, delay: 2.2, duration: 2.1, drift: 4 },
    { x: 156, r: 1.4, delay: 1.5, duration: 2.8, drift: -5 },
    { x: 172, r: 1.0, delay: 0.3, duration: 2.3, drift: 6 },
  ];
</script>

<svg
  class:live
  viewBox="0 -36 200 186"
  {width}
  height={Math.round((width * 186) / 200)}
  aria-hidden="true"
  focusable="false"
>
  <defs>
    <linearGradient id={id('iron')} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3B2C24" />
      <stop offset="0.35" stop-color="#1E1714" />
      <stop offset="1" stop-color="#0C0A09" />
    </linearGradient>
    <linearGradient id={id('drip')} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFC266" />
      <stop offset="0.45" stop-color="#FF7A1A" />
      <stop offset="1" stop-color="#7A2306" />
    </linearGradient>
    <radialGradient id={id('pool')} cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FF7A1A" stop-opacity="0.45" />
      <stop offset="1" stop-color="#FF7A1A" stop-opacity="0" />
    </radialGradient>
    <filter id={id('heat')} x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.2" result="blur" />
      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <clipPath id={id('body')}>
      <path
        id={id('shape')}
        d="M6 41C26 32 44 27 64 26H182Q188 26 188 32V48Q188 54 182 55L162 57C151 60 146 70 146 84V96C152 104 162 110 176 113Q182 115 182 121V128H48V121Q48 115 54 113C68 110 78 104 84 96V84C84 70 78 62 66 58C46 52 26 47 6 41Z"
      />
    </clipPath>
  </defs>

  <ellipse class="pool" cx="115" cy="132" rx="78" ry="9" fill={url('pool')} />
  <use href="#{id('shape')}" fill={url('iron')} stroke="#4A372D" stroke-width="1.2" />

  <g clip-path={url('body')}>
    <rect x="160" y="31" width="9" height="9" fill="#080605" />
    <circle cx="147" cy="35" r="2.6" fill="#080605" />
    <g fill="none" stroke="#FF7A1A" stroke-width="1" stroke-linecap="round" opacity="0.32">
      <path d="M12 40L24 46L38 47M64 34L74 46L70 56M84 40L92 58L88 74M126 34L134 50L144 54M160 44L168 52M58 122L70 116L82 120M130 122L144 116L160 120L172 116M94 100L100 106M126 92L134 100" />
    </g>
    <g class="cracks" filter={url('heat')} fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#FF7A1A" stroke-width="2.4" d="M104 27L110 40L103 52L113 66L106 80L114 96L108 112L120 128" />
      <path stroke="#FF7A1A" stroke-width="1.8" d="M113 66L126 72M106 80L95 88M108 112L94 118L84 128" />
      <path stroke="#FF7A1A" stroke-width="2" d="M20 39L34 44L46 41L58 49" />
      <path stroke="#FF7A1A" stroke-width="1.6" d="M150 27L156 42L172 47L188 44" />
      <path stroke="#FFD9A0" stroke-width="0.8" d="M104 27L110 40L103 52L113 66L106 80L114 96L108 112L120 128M20 39L34 44L46 41L58 49M150 27L156 42L172 47" />
    </g>
  </g>

  <g filter={url('heat')}>
    <path fill="#FF7A1A" d="M40 30C52 26.5 60 26 66 26H182Q187 26 187.5 29.5Q176 31 160 29.5Q140 31.5 122 29Q102 31.5 84 29.2Q64 31 40 30Z" />
    {#each DRIPS as drip (drip.x)}
      <path class="drip" style:animation-delay="{drip.delay}s" fill={url('drip')} d={drip.d} />
      <circle class="drop" style:animation-delay="{drip.delay + 1.7}s" cx={drip.x} cy={drip.y} r="1.6" fill="#FF7A1A" />
    {/each}
  </g>

  <g fill="#1A1411">
    <rect x="55" y="26.2" width="12" height="2.6" rx="1.3" />
    <rect x="79" y="26.2" width="10" height="2.4" rx="1.2" />
    <rect x="103" y="26.2" width="19" height="2.6" rx="1.3" />
    <rect x="138" y="26.2" width="13" height="2.4" rx="1.2" />
    <rect x="157" y="26.2" width="15" height="2.6" rx="1.3" />
  </g>

  {#if live}
    <g class="sparks">
      {#each SPARKS as spark (spark.x)}
        <circle
          class="spark"
          style:animation-delay="{spark.delay}s"
          style:animation-duration="{spark.duration}s"
          style:--drift="{spark.drift}px"
          cx={spark.x}
          cy="24"
          r={spark.r}
          fill={spark.r > 1.3 ? '#FFC266' : '#FF7A1A'}
        />
      {/each}
    </g>
  {/if}
</svg>

<style>
  svg {
    display: block;
    overflow: visible;
  }

  .drop,
  .spark {
    opacity: 0;
  }

  /* Motion only for people who have not asked their phone for less of it. */
  @media (prefers-reduced-motion: no-preference) {
    .live .drip {
      transform-box: fill-box;
      transform-origin: 50% 0;
      animation: stretch 4.2s ease-in-out infinite;
    }

    .live .drop {
      transform-box: fill-box;
      animation: fall 4.2s ease-in infinite;
    }

    .live .cracks {
      animation: breathe 3.6s ease-in-out infinite;
    }

    .live .pool {
      transform-box: fill-box;
      transform-origin: center;
      animation: breathe 3.6s ease-in-out infinite;
    }

    .live .spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: rise 2.6s ease-out infinite;
    }
  }

  @keyframes stretch {
    0%,
    100% {
      transform: scaleY(0.7);
    }
    40% {
      transform: scaleY(1.25);
    }
    45% {
      transform: scaleY(0.75);
    }
  }

  @keyframes fall {
    0%,
    38% {
      opacity: 0;
      transform: translateY(0);
    }
    42% {
      opacity: 1;
    }
    70% {
      opacity: 0;
      transform: translateY(70px) scaleY(1.4);
    }
    100% {
      opacity: 0;
      transform: translateY(70px);
    }
  }

  @keyframes breathe {
    0%,
    100% {
      opacity: 0.8;
    }
    50% {
      opacity: 1;
    }
  }

  @keyframes rise {
    0% {
      opacity: 0;
      transform: translate(0, 0) scale(1);
    }
    15% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(var(--drift), -52px) scale(0.3);
    }
  }
</style>
