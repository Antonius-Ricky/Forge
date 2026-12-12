// The end time is stored, not a countdown, so the timer stays right after switching apps or reloading.
const KEY = 'forge.restEndsAt';

export const rest = $state({
  endsAt: Number(localStorage.getItem(KEY)) || 0,
  now: Date.now(),
  finished: false,
});

let ticker: ReturnType<typeof setInterval> | undefined;
let finishedTimer: ReturnType<typeof setTimeout> | undefined;
let audio: AudioContext | undefined;
let wakeLock: WakeLockSentinel | undefined;

export function remainingSeconds(): number {
  return rest.endsAt ? Math.max(0, Math.ceil((rest.endsAt - rest.now) / 1000)) : 0;
}

/** Call from a tap: browsers only allow sound that a tap has unlocked. */
export function startRest(seconds: number): void {
  audio ??= new AudioContext();
  void audio.resume();
  setEnd(Date.now() + seconds * 1000);
  rest.finished = false;
  clearTimeout(finishedTimer);
  void keepScreenOn();
  run();
}

export function addRest(seconds: number): void {
  if (rest.endsAt) setEnd(rest.endsAt + seconds * 1000);
  tick();
}

export function stopRest(): void {
  setEnd(0);
  rest.finished = false;
  stop();
}

export function dismissFinished(): void {
  rest.finished = false;
}

function setEnd(endsAt: number) {
  rest.endsAt = endsAt;
  if (endsAt) localStorage.setItem(KEY, String(endsAt));
  else localStorage.removeItem(KEY);
}

function run() {
  clearInterval(ticker);
  ticker = setInterval(tick, 250);
  tick();
}

function stop() {
  clearInterval(ticker);
  ticker = undefined;
  void wakeLock?.release();
  wakeLock = undefined;
}

function tick() {
  rest.now = Date.now();
  if (!rest.endsAt || rest.now < rest.endsAt) return;
  setEnd(0);
  stop();
  rest.finished = true;
  alertDone();
  clearTimeout(finishedTimer);
  finishedTimer = setTimeout(() => (rest.finished = false), 8000);
}

function alertDone() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio || audio.state !== 'running') return;
  for (let i = 0; i < 3; i++) {
    const start = audio.currentTime + i * 0.25;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  }
}

/** The countdown can only alert while Forge is on screen, so the screen stays on during rest. */
async function keepScreenOn() {
  if (wakeLock || !('wakeLock' in navigator) || document.hidden) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => (wakeLock = undefined));
  } catch {
    wakeLock = undefined;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  if (rest.endsAt) void keepScreenOn();
});

if (rest.endsAt) run();
