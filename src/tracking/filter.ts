import type { Point } from './handFrame';

/**
 * One Euro filter: heavy smoothing when still (no jitter), light smoothing when
 * moving fast (no lag). https://gery.casiez.net/1euro/
 */
export interface OneEuroParams {
  /** Cutoff in Hz at rest. Lower is steadier. */
  minCutoff: number;
  /** How quickly the cutoff rises with speed. Higher is less laggy. */
  beta: number;
  /** Cutoff in Hz for the speed estimate. */
  dCutoff: number;
}

function smoothingFactor(cutoff: number, dt: number): number {
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
}

export class OneEuro {
  private value: number | null = null;
  private speed = 0;
  private time = 0;

  constructor(private readonly params: OneEuroParams) {}

  next(x: number, timeMs: number): number {
    if (this.value === null) {
      this.value = x;
      this.time = timeMs;
      return x;
    }
    const dt = (timeMs - this.time) / 1000;
    if (dt <= 0) return this.value;
    this.time = timeMs;

    const rawSpeed = (x - this.value) / dt;
    this.speed += smoothingFactor(this.params.dCutoff, dt) * (rawSpeed - this.speed);
    const cutoff = this.params.minCutoff + this.params.beta * Math.abs(this.speed);
    this.value += smoothingFactor(cutoff, dt) * (x - this.value);
    return this.value;
  }

  reset(): void {
    this.value = null;
    this.speed = 0;
  }
}

/** Applies a One Euro filter to every coordinate of a set of landmarks. */
export class PointsFilter {
  private filters: OneEuro[][] = [];

  constructor(private readonly params: OneEuroParams) {}

  next(points: Point[], timeMs: number): Point[] {
    return points.map((p, i) => {
      this.filters[i] ??= [new OneEuro(this.params), new OneEuro(this.params), new OneEuro(this.params)];
      const [fx, fy, fz] = this.filters[i];
      return { x: fx.next(p.x, timeMs), y: fy.next(p.y, timeMs), z: fz.next(p.z, timeMs) };
    });
  }

  reset(): void {
    this.filters = [];
  }
}
