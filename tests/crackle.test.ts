import { describe, expect, it } from 'vitest';
import { snapsBetween } from '../src/audio/crackle';

function seeded(): () => number {
  let state = 7;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

describe('snapsBetween', () => {
  const { snaps, next } = snapsBetween(10, 70, seeded());

  it('keeps within the window and hands on the next time', () => {
    expect(snaps.every((s) => s.at >= 10 && s.at < 70)).toBe(true);
    expect(next).toBeGreaterThanOrEqual(70);
  });

  it('crackles a few times a second', () => {
    expect(snaps.length / 60).toBeGreaterThan(2);
    expect(snaps.length / 60).toBeLessThan(5);
  });

  it('stays quiet and short', () => {
    expect(Math.max(...snaps.map((s) => s.volume))).toBeLessThan(0.35);
    expect(Math.max(...snaps.map((s) => s.length))).toBeLessThan(0.07);
  });
});
