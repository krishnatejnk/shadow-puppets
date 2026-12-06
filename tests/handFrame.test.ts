import { describe, expect, it } from 'vitest';
import { toHandFrame, type RawHand } from '../src/tracking/handFrame';
import { HandSmoother, LOST_AFTER_MS } from '../src/tracking/smoother';

const raw = (x: number): RawHand => ({
  landmarks: [{ x, y: 0.25, z: 0.1 }],
  worldLandmarks: [{ x: 0.03, y: 0.02, z: 0.01 }],
  handedness: 'Right',
  score: 0.9,
});

describe('toHandFrame', () => {
  it('mirrors left to right and measures in image heights', () => {
    const { points, world } = toHandFrame(raw(0.25), 4 / 3);
    expect(points[0].x).toBeCloseTo(0.75 * (4 / 3));
    expect(points[0].y).toBe(0.25);
    expect(world[0]).toEqual({ x: -0.03, y: 0.02, z: 0.01 });
  });
});

describe('HandSmoother', () => {
  it('does not glide in from where a lost hand was', () => {
    const smoother = new HandSmoother();
    smoother.next(toHandFrame(raw(0.9), 1), 0);
    const back = smoother.next(toHandFrame(raw(0.1), 1), LOST_AFTER_MS + 1);
    expect(back.points[0].x).toBeCloseTo(0.9);
  });
});
