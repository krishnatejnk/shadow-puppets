import { Crackle } from './audio/crackle';
import { keepAwake } from './camera/awake';
import { newFrames } from './camera/frames';
import { CameraMeter, DARK_BELOW } from './camera/meter';
import { describeCameraError, startCamera, stopCamera } from './camera/webcam';
import { slowPart } from './debug/diagnose';
import { drawOverlay } from './debug/overlay';
import { POSE_LABELS } from './debug/poses';
import { PoseRecorder } from './debug/recorder';
import { Rate } from './debug/stats';
import { clipFormat, recordClip, type Clip } from './export/clip';
import { fileName, saveFile } from './export/save';
import { Scene } from './render/scene';
import { Recognizer, type Recognition } from './shapes/recognizer';
import { SHAPES } from './shapes/registry';
import { toHandFrame, type HandFrame, type RawHand } from './tracking/handFrame';
import { createHandTracker } from './tracking/landmarker';
import { graphicsName, softwareGraphics } from './tracking/graphics';
import { HandSmoother } from './tracking/smoother';
import { browserStore, Discoveries } from './ui/discoveries';
import { hintFor } from './ui/hints';
import { Hud } from './ui/hud';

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
  /** Present for the camera only. */
  video?: HTMLVideoElement;
  meter?: CameraMeter;
  detectMs(): number;
}

let source: HandSource | null = null;
// `?debug` opens the debug view where there is no keyboard, such as on a phone.
let showDebug = query.has('debug');
let raw: HandFrame | null = null;
let smoothed: HandFrame | null = null;
let failure = '';

const recorder = new PoseRecorder();
const smoother = new HandSmoother();
const recognizer = new Recognizer();
let recognition: Recognition = { shape: null, facing: 1 };
const renderRate = new Rate();
const detectRate = new Rate();

const hud = new Hud();
const wantsReplay = import.meta.env.DEV && query.has('replay');
// A replay in development must not mark animals as found.
const discoveries = new Discoveries(wantsReplay ? null : browserStore());
if (query.has('reset')) discoveries.reset();
let handSeenAt = 0;
let snapshotWanted = false;
let clip: Clip | null = null;
const format = clipFormat();
if (!format) hud.recordButton.hidden = true;
const crackle = new Crackle();
if (typeof AudioContext === 'undefined') hud.soundButton.hidden = true;

startButton.addEventListener('click', async () => {
  startButton.disabled = true;
  let video: HTMLVideoElement | undefined;
  try {
    statusLine.textContent = 'waiting for the camera…';
    video = await startCamera();
  } catch (error) {
    statusLine.textContent = describeCameraError(error);
    startButton.textContent = 'try again';
    startButton.disabled = false;
    return;
  }
  try {
    statusLine.textContent = 'lighting the candle…';
    source = await cameraSource(video);
    watchCamera(video);
    showStage();
  } catch (error) {
    console.error(error);
    stopCamera(video);
    statusLine.textContent = 'Hand tracking could not start. Check your connection and try again.';
    startButton.disabled = false;
  }
});

function showStage(): void {
  intro.hidden = true;
  hud.visible = true;
  hud.setFound(discoveries.label);
  handSeenAt = performance.now();
}

/** If the camera is unplugged or access is withdrawn, go back to the start. */
function watchCamera(video: HTMLVideoElement): void {
  const stream = video.srcObject as MediaStream;
  const letSleep = keepAwake();
  // Phones pause the hidden video when you switch away; start it again.
  const resume = () => {
    if (document.visibilityState === 'visible') video.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', resume);
  stream.getVideoTracks()[0]?.addEventListener('ended', () => {
    letSleep();
    document.removeEventListener('visibilitychange', resume);
    stopCamera(video);
    source = null;
    raw = smoothed = null;
    recognition = { shape: null, facing: 1 };
    clip?.stop();
    hud.visible = false;
    intro.hidden = false;
    statusLine.textContent = 'The camera stopped.';
    startButton.textContent = 'try again';
    startButton.disabled = false;
  });
}

hud.soundButton.addEventListener('click', async () => {
  try {
    hud.setSound(await crackle.toggle());
  } catch (error) {
    console.error(error);
    hud.soundButton.hidden = true;
  }
});

hud.snapshotButton.addEventListener('click', () => (snapshotWanted = true));

hud.recordButton.addEventListener('click', () => {
  if (clip) return clip.stop();
  if (!format) return;
  const shape = recognition.shape;
  try {
    clip = recordClip(stage, format);
  } catch (error) {
    console.error(error);
    hud.setHint('this browser could not record');
    return;
  }
  clip.done
    .then(({ blob, extension }) => saveFile(blob, fileName(recognition.shape ?? shape, extension)))
    .catch((error) => console.error(error))
    .finally(() => (clip = null));
});

async function cameraSource(video: HTMLVideoElement): Promise<HandSource> {
  // `?cpu` forces CPU tracking, for machines where the GPU path misbehaves.
  const tracker = await createHandTracker(query.has('cpu'));
  // The first detection is far slower than the rest; get it done behind the intro.
  tracker.detect(video, performance.now());
  const isNewFrame = newFrames(video);
  let detectMs = 0;
  return {
    video,
    meter: new CameraMeter(video),
    detectMs: () => detectMs,
    aspect: () => video.videoWidth / video.videoHeight || 4 / 3,
    poll(now) {
      // The screen refreshes faster than the camera; only detect on new frames.
      if (video.readyState < 2 || !isNewFrame(now)) return undefined;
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
        if (smoothed) {
          handSeenAt = now;
          if (recognition.shape && discoveries.add(recognition.shape)) {
            hud.celebrate(recognition.shape);
            hud.setFound(discoveries.label);
          }
        }
      }
    } catch (error) {
      if (!failure) console.error(error);
      failure = 'tracking error — try adding ?cpu to the address';
    }
    if (source?.video) recorder.update(now, source.video);
    renderRate.tick(now);

    scene.locked = clip !== null;
    scene.render(smoothed, recognition, aspect, now);
    // The picture can only be read in the same frame it was drawn.
    if (snapshotWanted) takeSnapshot();
    updateHud(now);
    drawDebug(scene, aspect, now);
  };
  requestAnimationFrame(frame);
}

function takeSnapshot(): void {
  snapshotWanted = false;
  const shape = recognition.shape;
  stage.toBlob((blob) => {
    if (blob) void saveFile(blob, fileName(shape, 'png'));
  }, 'image/png');
}

function updateHud(now: number): void {
  hud.setRecording(clip ? now - clip.startedAt : null);
  if (!source) return;
  const handMissingMs = now - handSeenAt;
  const light = handMissingMs > 1000 ? (source.meter?.brightness(now) ?? null) : null;
  hud.setHint(
    failure ||
      hintFor({
        found: discoveries.found,
        shape: smoothed ? recognition.shape : null,
        handMissingMs,
        dark: light !== null && light < DARK_BELOW,
        now,
      }),
  );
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

  const screenFps = renderRate.perSecond(now);
  const trackingFps = detectRate.perSecond(now);
  const { meter } = source;
  const cameraFps = meter?.fps() ?? null;
  const light = meter?.brightness(now) ?? null;

  drawOverlay(overlayCtx, {
    layout: scene.layout,
    aspect,
    raw,
    smoothed,
    lines: [
      `screen ${screenFps} fps   tracking ${trackingFps} fps   camera ${cameraFps?.toFixed(0) ?? '?'} fps`,
      source.describe(),
      `light ${light?.toFixed(0) ?? '?'}/100   graphics: ${graphicsName()}`,
      ...(meter ? [slowPart({ screenFps, trackingFps, cameraFps, detectMs: source.detectMs(), software: softwareGraphics() })] : []),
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
  if (softwareGraphics()) {
    statusLine.textContent = 'This may be slow: graphics acceleration looks to be off in this browser.';
  }

  const wanted = query.get('replay');
  if (wantsReplay && wanted) {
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
      detectMs: () => 0,
    };
    showStage();
  }
}

void boot();
