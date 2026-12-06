import { FINGER, ramp, type Features } from './features';

/**
 * All five fingertips pinched into a beak that points sideways or down. The
 * wrist angle is not used: it depends too much on how the arm is held.
 */
export function swanScore(f: Features): number {
  const pinched = 1 - ramp(f.tipSpread, 0.45, 0.58);
  // A fist also bunches the fingertips, but close to the wrist.
  const reaching = ramp(f.tipReach, 1.0, 1.2);
  const level = 1 - ramp((f.elevation[FINGER.index] + f.elevation[FINGER.middle]) / 2, 35, 55);
  return pinched * reaching * level;
}
