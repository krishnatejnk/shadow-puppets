import { SHAPES, type ShapeId } from '../shapes/registry';

/** How to make each shape, in the words shown at the bottom of the screen. */
export const HOW_TO: Record<ShapeId, string> = {
  rabbit: 'make a rabbit: two fingers up, thumb on the rest',
  dog: 'try a dog: hand sideways, thumb up, drop your little finger',
  snail: 'try a snail: make a fist, two fingers out sideways',
  swan: 'try a swan: pinch all five fingertips, point them sideways',
};

const ROTATE_MS = 7000;
const NO_HAND_AFTER_MS = 5000;

export interface HintInput {
  found: ReadonlySet<ShapeId>;
  /** The animal on screen now, if any. */
  shape: ShapeId | null;
  /** How long no hand has been seen. */
  handMissingMs: number;
  dark: boolean;
  now: number;
}

/** The one line of guidance; empty while a puppet is on screen. */
export function hintFor({ found, shape, handMissingMs, dark, now }: HintInput): string {
  if (shape) return '';
  if (handMissingMs > NO_HAND_AFTER_MS) {
    return dark ? 'it looks dark: add some light' : 'hold your hand up to the camera';
  }
  const left = SHAPES.filter((s) => !found.has(s.id));
  if (!left.length) return 'all four found: now try your other hand';
  return HOW_TO[left[Math.floor(now / ROTATE_MS) % left.length].id];
}
