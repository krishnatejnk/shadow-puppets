import { curled, extended, FINGER, ramp, type Features } from './features';

/** A fist with index and middle out sideways as antennae. Upright is the rabbit. */
export function snailScore(f: Features): number {
  const antennae = Math.min(extended(f.bend[FINGER.index]), extended(f.bend[FINGER.middle]));
  const folded = curled((f.bend[FINGER.ring] + f.bend[FINGER.pinky]) / 2);
  const sideways = 1 - ramp((Math.abs(f.elevation[FINGER.index]) + Math.abs(f.elevation[FINGER.middle])) / 2, 40, 52);
  return antennae * folded * sideways;
}
