import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { softwareGraphics } from './graphics';
import type { RawHand } from './handFrame';

export interface HandTracker {
  readonly delegate: 'GPU' | 'CPU';
  detect(video: HTMLVideoElement, timeMs: number): RawHand | null;
}

/** Loads the model and WASM from our own origin; see scripts/copy-wasm.mjs. */
export async function createHandTracker(forceCpu = false): Promise<HandTracker> {
  const base = import.meta.env.BASE_URL;
  const fileset = await FilesetResolver.forVisionTasks(`${base}wasm`);
  const create = (delegate: 'GPU' | 'CPU') =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate },
      runningMode: 'VIDEO',
      numHands: 1,
    });

  // Imitated graphics "work" but are far slower than asking the processor directly.
  let delegate: 'GPU' | 'CPU' = forceCpu || softwareGraphics() ? 'CPU' : 'GPU';
  let landmarker: HandLandmarker;
  try {
    landmarker = await create(delegate);
  } catch (error) {
    if (delegate === 'CPU') throw error;
    console.warn('GPU hand tracking unavailable, using CPU.', error);
    delegate = 'CPU';
    landmarker = await create(delegate);
  }

  return {
    delegate,
    detect(video, timeMs) {
      const result = landmarker.detectForVideo(video, timeMs);
      if (!result.landmarks.length) return null;
      const side = result.handedness[0]?.[0];
      return {
        landmarks: result.landmarks[0].map(({ x, y, z }) => ({ x, y, z })),
        worldLandmarks: result.worldLandmarks[0].map(({ x, y, z }) => ({ x, y, z })),
        handedness: side?.categoryName ?? '?',
        score: side?.score ?? 0,
      };
    },
  };
}
