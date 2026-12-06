import type { HandFrame } from '../tracking/handFrame';
import { FINGER, ramp, type Features } from './features';

/**
 * Hand sideways with the fingers out and the thumb up as an ear. The pinky is
 * deliberately not part of this: it is the jaw, and may be open or closed.
 */
export function dogScore(f: Features): number {
  const level = 1 - ramp((Math.abs(f.elevation[FINGER.index]) + Math.abs(f.elevation[FINGER.middle])) / 2, 32, 46);
  // Lenient: seen from the side, straight fingers can read as quite bent.
  const out = 1 - ramp((f.bend[FINGER.index] + f.bend[FINGER.middle] + f.bend[FINGER.ring]) / 3, 78, 102);
  const together = 1 - ramp(f.gap(8, 12), 0.45, 0.65);
  const ear = ramp(f.thumbHeight, 0.25, 0.5);
  return Math.min(level, out, together) * ear;
}

/** How far the jaw is open, 0..1: the angle between the middle finger and pinky. */
export function jawOpening({ points }: HandFrame): number {
  const heading = (from: number, to: number) => Math.atan2(points[to].y - points[from].y, points[to].x - points[from].x);
  const between = heading(17, 20) - heading(9, 12);
  const degrees = Math.abs(Math.atan2(Math.sin(between), Math.cos(between))) * (180 / Math.PI);
  return ramp(degrees, 6, 27);
}
