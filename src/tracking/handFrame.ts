export interface Point {
  x: number;
  y: number;
  z: number;
}

/** One detected hand exactly as the model reports it. This is what gets recorded. */
export interface RawHand {
  /** Normalised to the camera image, not mirrored. */
  landmarks: Point[];
  /** Metres, centred on the hand. */
  worldLandmarks: Point[];
  handedness: string;
  score: number;
}

/** The same hand in the coordinates the rest of the app uses. */
export interface HandFrame {
  /** Mirrored like a mirror; units of image height, so x runs 0..aspect and y 0..1. */
  points: Point[];
  /** Mirrored to match `points`; metres. */
  world: Point[];
  handedness: string;
  score: number;
}

export function toHandFrame(raw: RawHand, aspect: number): HandFrame {
  return {
    points: raw.landmarks.map((p) => ({ x: (1 - p.x) * aspect, y: p.y, z: p.z * aspect })),
    world: raw.worldLandmarks.map((p) => ({ x: -p.x, y: p.y, z: p.z })),
    handedness: raw.handedness,
    score: raw.score,
  };
}
