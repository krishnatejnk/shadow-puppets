import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PoseRecording } from '../src/debug/recorder';
import { apparentScale } from '../src/puppets/handShadow';
import { candleAt } from '../src/render/candle';
import { softnessFor, softnessScale } from '../src/render/depth';
import { computeLayout, toScreen } from '../src/render/layout';
import { Presence } from '../src/render/presence';
import { toHandFrame, type HandFrame } from '../src/tracking/handFrame';

const dir = new URL('./fixtures/', import.meta.url);
const recordings = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as PoseRecording);

describe('layout', () => {
  it('centres the camera image on the paper', () => {
    const layout = computeLayout(1600, 900, 4 / 3);
    const middle = toScreen(layout, { x: 2 / 3, y: 0.5 });
    expect(middle.x).toBeCloseTo(800);
    expect(middle.y).toBeCloseTo(450);
  });

  it('crops only a little of the camera view on a wide screen', () => {
    const layout = computeLayout(1600, 900, 4 / 3);
    const cropped = (toScreen(layout, { x: 0, y: 1 }).y - toScreen(layout, { x: 0, y: 0 }).y) / layout.paper.height;
    expect(cropped).toBeGreaterThan(1);
    expect(cropped).toBeLessThan(1.25);
  });
});

describe('apparentScale on recorded hands', () => {
  it('gives a plausible palm size for every frame', () => {
    for (const { frames, video } of recordings) {
      for (const frame of frames) {
        const palm = apparentScale(toHandFrame(frame, video.width / video.height)) * 0.09;
        expect(palm).toBeGreaterThan(0.03);
        expect(palm).toBeLessThan(1);
      }
    }
  });
});

describe('softnessFor', () => {
  it('blurs more as the hand comes closer, within limits', () => {
    expect(softnessFor(1)).toBeLessThan(softnessFor(3));
    expect(softnessFor(3)).toBeLessThan(softnessFor(5));
    expect(softnessFor(0)).toBe(softnessFor(0.5));
    expect(softnessFor(50)).toBe(softnessFor(6));
  });
});

describe('candleAt', () => {
  it('stays a gentle flicker over ten minutes', () => {
    for (let t = 0; t < 600; t += 0.05) {
      const { dx, dy, intensity } = candleAt(t);
      expect(Math.abs(dx)).toBeLessThan(0.02);
      expect(Math.abs(dy)).toBeLessThan(0.02);
      expect(Math.abs(intensity - 1)).toBeLessThan(0.15);
    }
  });
});

describe('Presence', () => {
  const hand = {} as HandFrame;

  it('fades in, holds through a short gap, then fades out', () => {
    const presence = new Presence();
    let now = 0;
    const run = (value: HandFrame | null, ms: number) => {
      let out = presence.update(value, now);
      for (const end = now + ms; now < end; ) out = presence.update(value, (now += 16));
      return out;
    };
    expect(run(hand, 300).alpha).toBe(1);
    expect(run(null, 200)).toEqual({ hand, alpha: 1 });
    const fading = run(null, 200);
    expect(fading.alpha).toBeGreaterThan(0);
    expect(fading.alpha).toBeLessThan(1);
    expect(run(null, 600)).toEqual({ hand: null, alpha: 0 });
  });
});

describe('softnessScale', () => {
  it('leaves wide screens alone and sharpens tall ones to match the smaller hand', () => {
    expect(softnessScale(810, 726)).toBe(1);
    expect(softnessScale(464, 808)).toBeCloseTo(0.574, 2);
  });
});
