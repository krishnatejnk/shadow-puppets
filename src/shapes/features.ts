import type { HandFrame, Point } from '../tracking/handFrame';

export const FINGER = { thumb: 0, index: 1, middle: 2, ring: 3, pinky: 4 } as const;

/** What the shape rules look at, derived from one hand. */
export interface Features {
  /** Total bend at the two upper joints of each finger, degrees (0 = straight). */
  bend: number[];
  /** Angle of each finger above horizontal on screen, -90..90 degrees. */
  elevation: number[];
  /** Distance between two landmarks, in palm lengths. */
  gap(a: number, b: number): number;
  /** How far the thumb tip sits above the index knuckle on screen, in palm lengths. */
  thumbHeight: number;
  /** Farthest fingertip from the middle of all five, in palm lengths. Small = pinched. */
  tipSpread: number;
  /** Distance from the wrist to the middle of the fingertips, in palm lengths. */
  tipReach: number;
}

export function features({ points, world }: HandFrame): Features {
  const palm = distance(world[0], world[9]) || 1;
  const joints = [1, 5, 9, 13, 17];
  const tips = [4, 8, 12, 16, 20].map((i) => world[i]);
  const middle = {
    x: tips.reduce((sum, p) => sum + p.x, 0) / tips.length,
    y: tips.reduce((sum, p) => sum + p.y, 0) / tips.length,
    z: tips.reduce((sum, p) => sum + p.z, 0) / tips.length,
  };
  const screenPalm = Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y) || 1;
  return {
    bend: joints.map(
      (base) =>
        angle(sub(world[base + 1], world[base]), sub(world[base + 2], world[base + 1])) +
        angle(sub(world[base + 2], world[base + 1]), sub(world[base + 3], world[base + 2])),
    ),
    elevation: joints.map((base) => {
      const dx = points[base + 3].x - points[base].x;
      const dy = points[base + 3].y - points[base].y;
      return degrees(Math.atan2(-dy, Math.abs(dx)));
    }),
    gap: (a, b) => distance(world[a], world[b]) / palm,
    thumbHeight: (points[5].y - points[4].y) / screenPalm,
    tipSpread: Math.max(...tips.map((tip) => distance(tip, middle))) / palm,
    tipReach: distance(middle, world[0]) / palm,
  };
}

/** 0 below `from`, 1 above `to`, eased in between. */
export function ramp(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Measured on real recordings: "straight" fingers often read 25-75 degrees.
/** How straight a finger is, 0..1. */
export const extended = (bend: number): number => 1 - ramp(bend, 55, 85);
/** How folded a finger is, 0..1. */
export const curled = (bend: number): number => ramp(bend, 55, 80);

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function angle(u: Point, v: Point): number {
  const lengths = Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z);
  if (lengths < 1e-12) return 0;
  const cosine = (u.x * v.x + u.y * v.y + u.z * v.z) / lengths;
  return degrees(Math.acos(Math.min(1, Math.max(-1, cosine))));
}

function degrees(radians: number): number {
  return (radians * 180) / Math.PI;
}
