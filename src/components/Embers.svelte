<script lang="ts">
  const COUNT = 25;
  const FRAME_MS = 1000 / 30;

  let canvas: HTMLCanvasElement;
  // Record bursts draw in front of the cards; the ambient embers stay behind them.
  let front: HTMLCanvasElement;

  interface Spark {
    x: number;
    y: number;
    size: number;
    speed: number;
    drift: number;
  }

  interface BurstSpark extends Spark {
    life: number;
  }

  $effect(() => {
    const context = canvas.getContext('2d');
    const frontContext = front.getContext('2d');
    if (!context || !frontContext) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const spawn = (y: number): Spark => ({
      x: Math.random(),
      y,
      size: 1 + Math.random() * 2,
      speed: 0.02 + Math.random() * 0.05,
      drift: (Math.random() - 0.5) * 0.02,
    });
    const sparks = Array.from({ length: COUNT }, () => spawn(Math.random()));
    let burst: BurstSpark[] = [];

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = front.width = width;
      canvas.height = front.height = height;
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (now - last < FRAME_MS - 1) return;
      const seconds = Math.min(now - last, 100) / 1000;
      last = now;

      context!.clearRect(0, 0, width, height);
      context!.fillStyle = '#ff7a1a';
      for (const spark of sparks) {
        spark.y -= spark.speed * seconds;
        spark.x += spark.drift * seconds;
        if (spark.y < 0) Object.assign(spark, spawn(1));
        // Sparks fade as they cool on the way up.
        context!.globalAlpha = spark.y * 0.7;
        context!.fillRect(spark.x * width, spark.y * height, spark.size, spark.size);
      }
      if (burst.length === 0) return;
      frontContext!.clearRect(0, 0, width, height);
      frontContext!.fillStyle = '#ff7a1a';
      burst = burst.filter((spark) => (spark.life -= seconds) > 0);
      for (const spark of burst) {
        spark.y -= spark.speed * seconds;
        spark.x += spark.drift * seconds;
        frontContext!.globalAlpha = Math.min(1, spark.life);
        frontContext!.fillRect(spark.x * width, spark.y * height, spark.size, spark.size);
      }
    }

    // A new personal record throws a shower of sparks up from the bottom.
    function celebrate() {
      if (!frame) return;
      burst = Array.from({ length: 40 }, () => ({
        x: 0.5 + (Math.random() - 0.5) * 0.4,
        y: 1,
        size: 2 + Math.random() * 2,
        speed: 0.35 + Math.random() * 0.45,
        drift: (Math.random() - 0.5) * 0.3,
        life: 1 + Math.random() * 0.8,
      }));
    }

    function restart() {
      cancelAnimationFrame(frame);
      frame = 0;
      burst = [];
      context!.clearRect(0, 0, width, height);
      frontContext!.clearRect(0, 0, width, height);
      if (document.hidden || reducedMotion.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }

    resize();
    restart();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', restart);
    reducedMotion.addEventListener('change', restart);
    window.addEventListener('forge:record', celebrate);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', restart);
      reducedMotion.removeEventListener('change', restart);
      window.removeEventListener('forge:record', celebrate);
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>
<canvas bind:this={front} class="front" aria-hidden="true"></canvas>

<style>
  canvas {
    position: fixed;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .front {
    z-index: 20;
  }
</style>
