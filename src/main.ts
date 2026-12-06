import { describeCameraError, startCamera, stopCamera } from './camera/webcam';
import { drawOverlay } from './debug/overlay';
import { POSE_LABELS } from './debug/poses';
import { PoseRecorder } from './debug/recorder';
import { Rate } from './debug/stats';
import { Scene } from './render/scene';
import { Recognizer, type Recognition } from './shapes/recognizer';
import { SHAPES } from './shapes/registry';
import { toHandFrame, type HandFrame, type RawHand } from './tracking/handFrame';
import { createHandTracker } from './tracking/landmarker';
import { HandSmoother } from './tracking/smoother';

const stage = document.querySelector<HTMLCanvasElement>('#stage')!;
const overlay = document.querySelector<HTMLCanvasElement>('#overlay')!;
const intro = document.querySelector<HTMLElement>('#intro')!;
const startButton = document.querySelector<HTMLButtonElement>('#start')!;
const statusLine = document.querySelector<HTMLElement>('#status')!;
const overlayCtx = overlay.getContext('2d')!;

const query = new URLSearchParams(location.search);

/** Where hands come from: the camera, or in development a recording. */
interface HandSource {
  aspect(): number;
  /** Returns undefined when there is nothing new since the last call. */
  poll(now: number): RawHand | null | undefined;
  describe(): string;
  video?: HTMLVideoElement;
}

let source: HandSource | null = null;
let showDebug = false;
let raw: HandFrame | null = null;
let smoothed: HandFrame | null = null;
let failure = '';

const recorder = new PoseRecorder();
const smoother = new HandSmoother();
const recognizer = new Recognizer();
let recognition: Recognition = { shape: null, facing: 1 };
const renderRate = new Rate();
const detectRate = new Rate();

startButton.addEventListener('click', async () => {
  startButton.disabled = true;
  let video: HTMLVideoElement | undefined;
  try {
    statusLine.textContent = 'waiting for the camera…';
    video = await startCamera();
  } catch (error) {
    statusLine.textContent = describeCameraError(error);
    startButton.disabled = false;
    return;
  }
  try {
    statusLine.textContent = 'lighting the candle…';
    source = await cameraSource(video);
    intro.hidden = true;
  } catch (error) {
    console.error(error);
    stopCamera(video);
    statusLine.textContent = 'Hand tracking could not start. Check your connection and try again.';
    startButton.disabled = false;
  }
});

async function cameraSource(video: HTMLVideoElement): Promise<HandSource> {
  // `?cpu` forces CPU tracking, for machines where the GPU path misbehaves.
  const tracker = await createHandTracker(query.has('cpu'));
  // The first detection is far slower than the rest; get it done behind the intro.
  tracker.detect(video, performance.now());
  let lastVideoTime = -1;
  let detectMs = 0;
  return {
    video,
    aspect: () => video.videoWidth / video.videoHeight || 4 / 3,
    poll(now) {
      // The screen refreshes faster than the camera; only detect on new frames.
      if (video.currentTime === lastVideoTime || video.readyState < 2) return undefined;
      lastVideoTime = video.currentTime;
      const found = tracker.detect(video, now);
      const took = performance.now() - now;
      detectMs = detectMs ? detectMs * 0.9 + took * 0.1 : took;
      return found;
    },
    describe: () => `detect ${detectMs.toFixed(1)} ms on ${tracker.delegate}   camera ${video.videoWidth}x${video.videoHeight}`,
  };
}

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 'd') showDebug = !showDebug;
  if (!showDebug) return;
  if (key === 'c' && source?.video) recorder.start(performance.now());
  const label = POSE_LABELS[Number(key) - 1];
  if (label) recorder.label = label;
});

function start(scene: Scene): void {
  const frame = () => {
    requestAnimationFrame(frame);
    const now = performance.now();
    const aspect = source?.aspect() ?? 4 / 3;

    try {
      const found = source?.poll(now);
      if (found !== undefined) {
        detectRate.tick(now);
        recorder.add(found, now);
        raw = found ? toHandFrame(found, aspect) : null;
        smoothed = raw ? smoother.next(raw, now) : null;
        recognition = recognizer.update(smoothed, now);
        failure = '';
      }
    } catch (error) {
      if (!failure) console.error(error);
      failure = 'tracking error — try adding ?cpu to the address';
    }
    if (source?.video) recorder.update(now, source.video);
    renderRate.tick(now);

    scene.render(smoothed, recognition, aspect, now);
    drawDebug(scene, aspect, now);
  };
  requestAnimationFrame(frame);
}

function drawDebug(scene: Scene, aspect: number, now: number): void {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  if (overlay.width !== width || overlay.height !== height) {
    overlay.width = width;
    overlay.height = height;
  }
  overlayCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  overlayCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  if (!showDebug || !source) return;

  drawOverlay(overlayCtx, {
    layout: scene.layout,
    aspect,
    raw,
    smoothed,
    lines: [
      `screen ${renderRate.perSecond(now)} fps   tracking ${detectRate.perSecond(now)} fps`,
      source.describe(),
      smoothed ? `hand: model says ${smoothed.handedness} (${smoothed.score.toFixed(2)})` : 'no hand',
      `shape: ${recognition.shape ?? 'hand'}   ${SHAPES.map((s) => `${s.id} ${recognizer.tracker.score(s.id).toFixed(2)}`).join('  ')}`,
      `D hide   1-5 pose: ${POSE_LABELS.map((l) => (l === recorder.label ? `[${l}]` : l)).join(' ')}`,
      source.video ? recorder.status(now) : 'replaying a recording',
      ...(failure ? [failure] : []),
    ],
  });
}

async function boot(): Promise<void> {
  let scene: Scene;
  try {
    scene = new Scene(stage);
  } catch (error) {
    console.error(error);
    startButton.disabled = true;
    statusLine.textContent = 'This browser cannot draw the screen (WebGL2 is needed).';
    return;
  }
  start(scene);

  const wanted = query.get('replay');
  if (import.meta.env.DEV && wanted) {
    const replay = await (await import('./debug/replay')).loadReplay(wanted);
    if (!replay) {
      statusLine.textContent = `No recording matches "${wanted}".`;
      return;
    }
    let last: RawHand | undefined;
    source = {
      aspect: () => replay.aspect,
      poll(now) {
        const next = replay.at(now);
        if (next === last) return undefined;
        last = next;
        return next;
      },
      describe: () => replay.name,
    };
    intro.hidden = true;
  }
}

void boot();
