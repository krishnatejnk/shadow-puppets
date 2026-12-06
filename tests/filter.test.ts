import { describe, expect, it } from 'vitest';
import { OneEuro } from '../src/tracking/filter';

const params = { minCutoff: 1.2, beta: 6, dCutoff: 1 };
const FRAME = 1000 / 30;

describe('OneEuro', () => {
  it('passes the first value through', () => {
    expect(new OneEuro(params).next(0.4, 0)).toBe(0.4);
  });

  it('reduces jitter around a still value', () => {
    const filter = new OneEuro(params);
    const out: number[] = [];
    for (let i = 0; i < 90; i++) out.push(filter.next(0.5 + (i % 2 ? 0.004 : -0.004), i * FRAME));
    const settled = out.slice(30);
    expect(Math.max(...settled) - Math.min(...settled)).toBeLessThan(0.004);
  });

  it('keeps up with a fast move', () => {
    const filter = new OneEuro(params);
    let out = 0;
    // One image height per second, for one second.
    for (let i = 0; i <= 30; i++) out = filter.next(i / 30, i * FRAME);
    expect(1 - out).toBeLessThan(0.05);
  });

  it('ignores a repeated timestamp', () => {
    const filter = new OneEuro(params);
    filter.next(0, 0);
    expect(filter.next(1, 0)).toBe(0);
  });

  it('starts fresh after reset', () => {
    const filter = new OneEuro(params);
    filter.next(0, 0);
    filter.reset();
    expect(filter.next(1, FRAME)).toBe(1);
  });
});
