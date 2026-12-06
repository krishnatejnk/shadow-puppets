import { curled, extended, FINGER, ramp, type Features } from './features';

/**
 * Index and middle straight up as ears, ring and pinky folded. Touching them
 * with the thumb (the face) raises the score but is not required.
 */
export function rabbitScore(f: Features): number {
  const ears = Math.min(extended(f.bend[FINGER.index]), extended(f.bend[FINGER.middle]));
  const folded = curled((f.bend[FINGER.ring] + f.bend[FINGER.pinky]) / 2);
  // Up, not sideways: sideways is the snail.
  const upright = ramp((f.elevation[FINGER.index] + f.elevation[FINGER.middle]) / 2, 48, 64);
  const face = 1 - ramp(Math.min(f.gap(4, 16), f.gap(4, 20)), 0.45, 0.85);
  return ears * folded * upright * (0.75 + 0.25 * face);
}
