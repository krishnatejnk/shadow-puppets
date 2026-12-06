import { describeCameraError, startCamera, stopCamera } from './camera/webcam';
import { drawOverlay } from './debug/overlay';
import { POSE_LABELS } from './debug/poses';
import { PoseRecorder } from './debug/recorder';
import { Rate } from './debug/stats';
import { toHandFrame, type HandFrame } from './tracking/handFrame';
import { createHandTracker, type HandTracker } from './tracking/landmarker';
import { HandSmoother, LOST_AFTER_MS } from './tracking/smoother';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const intro = document.querySelector<HTMLElement>('#intro')!;
const startButton = document.querySelector<HTMLButtonElement>('#start')!;
const statusLine = document.querySelector<HTMLElement>('#status')!;
const ctx = canvas.getContext('2d')!;

// `?cpu` forces CPU tracking, for machines where the GPU path misbehaves.
const forceCpu = new URLSearchParams(location.search).has('cpu');

// On by default until there is a paper screen to look at (build step 2).
let showDebug = true;
const recorder = new PoseRecorder();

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
    const tracker = await createHandTracker(forceCpu);
    // The first detection is far slower than the rest; get it done behind the intro.
    tracker.detect(video, performance.now());
    intro.hidden = true;
    run(video, tracker);
  } catch (error) {
    console.error(error);
    stopCamera(video);
    statusLine.textContent = 'Hand tracking could not start. Check your connection and try again.';
    startButton.disabled = false;
  }
});

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 'd') showDebug = !showDebug;
  if (key === 'c' && showDebug) recorder.start(performance.now());
  const label = POSE_LABELS[Number(key) - 1];
  if (label) recorder.label = label;
});

function run(video: HTMLVideoElement, tracker: HandTracker): void {
  const smoother = new HandSmoother();
  const renderRate = new Rate();
  const detectRate = new Rate();
  let raw: HandFrame | null = null;
  let smoothed: HandFrame | null = null;
  let lastSeen = -Infinity;
  let lastVideoTime = -1;
  let detectMs = 0;
  let failure = '';

  const frame = () => {
    requestAnimationFrame(frame);
    const now = performance.now();
    const aspect = video.videoWidth / video.videoHeight || 4 / 3;

    // The screen refreshes faster than the camera; only detect on new frames.
    if (video.currentTime !== lastVideoTime && video.readyState >= 2) {
      lastVideoTime = video.currentTime;
      try {
        const found = tracker.detect(video, now);
        const took = performance.now() - now;
        detectMs = detectMs ? detectMs * 0.9 + took * 0.1 : took;
        detectRate.tick(now);
        recorder.add(found, now);
        if (found) {
          raw = toHandFrame(found, aspect);
          smoothed = smoother.next(raw, now);
          lastSeen = now;
        } else {
          raw = null;
        }
        failure = '';
      } catch (error) {
        if (!failure) console.error(error);
        failure = 'tracking error — try adding ?cpu to the address';
      }
    }
    if (now - lastSeen > LOST_AFTER_MS) smoothed = null;
    recorder.update(now, video);
    renderRate.tick(now);

    resize();
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (!showDebug) {
      ctx.fillStyle = 'rgba(243, 217, 168, 0.5)';
      ctx.font = '14px Georgia, serif';
      ctx.fillText('press D for the debug view', 14, window.innerHeight - 16);
      return;
    }
    drawOverlay(ctx, window.innerWidth, window.innerHeight, {
      aspect,
      raw,
      smoothed,
      lines: [
        `screen ${renderRate.perSecond(now)} fps   tracking ${detectRate.perSecond(now)} fps`,
        `detect ${detectMs.toFixed(1)} ms on ${tracker.delegate}   camera ${video.videoWidth}x${video.videoHeight}`,
        smoothed ? `hand: model says ${smoothed.handedness} (${smoothed.score.toFixed(2)})` : 'no hand',
        `D hide   1-5 pose: ${POSE_LABELS.map((l) => (l === recorder.label ? `[${l}]` : l)).join(' ')}`,
        recorder.status(now),
        ...(failure ? [failure] : []),
      ],
    });
  };
  requestAnimationFrame(frame);
}

/** Keeps the canvas sharp: its pixels match the window times the device ratio. */
function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
