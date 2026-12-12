<script lang="ts">
  import { readBarcode } from '../lib/barcode/barcode';
  import Sheet from './Sheet.svelte';

  let { oncode, onclose }: { oncode: (code: string) => void; onclose: () => void } = $props();

  type Camera = 'starting' | 'scanning' | 'paused' | 'blocked' | 'missing' | 'failed';

  const id = $props.id();
  let video: HTMLVideoElement;
  let camera = $state<Camera>('starting');
  let controls: { stop: () => void } | null = null;
  let closed = false;
  let typed = $state('');
  let tried = $state(false);
  const typedRead = $derived(readBarcode(typed));

  const MESSAGES: Record<Camera, string> = {
    starting: 'Starting the camera.',
    scanning: 'Hold the barcode flat inside the frame, about a hand away from the camera.',
    paused: 'The camera stopped while Forge was in the background.',
    blocked: 'Forge was not allowed to use the camera. Try again and allow it, or type the barcode below.',
    missing: 'Forge could not find a camera to use. Type the barcode below.',
    failed: "The camera didn't start. Try again, or type the barcode below.",
  };

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      camera = 'missing';
      return;
    }
    camera = 'starting';
    try {
      // The scanner code is only downloaded the first time you scan.
      const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
        import('@zxing/browser'),
        import('@zxing/library'),
      ]);
      if (closed) return;
      const formats = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A];
      // The 1D reader handles shop barcodes only; the general reader logs a warning for every empty frame.
      const reader = new BrowserMultiFormatOneDReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]), {
        delayBetweenScanAttempts: 150,
      });
      const started = await reader.decodeFromConstraints(
        { audio: false, video: { facingMode: { ideal: 'environment' } } },
        video,
        (result, _error, scan) => {
          if (!result || closed) return;
          const read = readBarcode(result.getText());
          if (!('code' in read)) return;
          scan.stop();
          controls = null;
          oncode(read.code);
        },
      );
      if (closed) {
        started.stop();
        return;
      }
      controls = started;
      camera = 'scanning';
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      camera =
        name === 'NotAllowedError' || name === 'SecurityError' ? 'blocked'
        : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing'
        : 'failed';
    }
  }

  function stopCamera() {
    controls?.stop();
    controls = null;
  }

  // The camera light must go off when you leave Forge or close the sheet.
  function visibility() {
    if (document.hidden && controls) {
      stopCamera();
      camera = 'paused';
    }
  }

  $effect(() => {
    start();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', visibility);
      stopCamera();
    };
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    tried = true;
    if (!('code' in typedRead)) return;
    stopCamera();
    closed = true;
    oncode(typedRead.code);
  }
</script>

<Sheet title="Scan a barcode" {onclose}>
  <div class="viewer" class:off={camera !== 'starting' && camera !== 'scanning'}>
    <video bind:this={video} muted playsinline aria-label="Camera view"></video>
    <div class="frame" aria-hidden="true"></div>
  </div>
  <p role="status">{MESSAGES[camera]}</p>
  {#if camera === 'paused' || camera === 'blocked' || camera === 'failed'}
    <button type="button" onclick={start}>Try the camera again</button>
  {/if}

  <form class="stack" novalidate onsubmit={submit}>
    <div class="field">
      <label for="{id}-code">Or type the barcode</label>
      <input
        id="{id}-code"
        inputmode="numeric"
        autocomplete="off"
        enterkeyhint="search"
        aria-invalid={tried && 'error' in typedRead}
        aria-describedby={tried && 'error' in typedRead ? `${id}-error` : `${id}-help`}
        bind:value={typed}
      />
      {#if tried && 'error' in typedRead}
        <p id="{id}-error" class="error">{typedRead.error}</p>
      {:else}
        <p id="{id}-help" class="muted">The digits under the bars, usually 13 of them.</p>
      {/if}
    </div>
    <button type="submit">Look up barcode</button>
  </form>
</Sheet>

<style>
  .viewer {
    position: relative;
    overflow: hidden;
    aspect-ratio: 4 / 3;
    border-radius: var(--radius);
    background: var(--bg);
  }

  .viewer.off {
    display: none;
  }

  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* An aiming guide: shop barcodes are wide and short. */
  .frame {
    position: absolute;
    inset: 30% 12%;
    border: 2px solid var(--text);
    border-radius: 8px;
    box-shadow: 0 0 0 999px rgb(10 7 6 / 0.35);
  }
</style>
