import { PointsFilter } from './filter';
import type { HandFrame } from './handFrame';

/** After this long without a hand, the next one is treated as new (no gliding in). */
export const LOST_AFTER_MS = 250;

export class HandSmoother {
  // `points` are in image heights, `world` in metres, hence the different beta.
  private readonly points = new PointsFilter({ minCutoff: 1.2, beta: 6, dCutoff: 1 });
  private readonly world = new PointsFilter({ minCutoff: 1.2, beta: 20, dCutoff: 1 });
  private lastSeen = -Infinity;

  next(hand: HandFrame, timeMs: number): HandFrame {
    if (timeMs - this.lastSeen > LOST_AFTER_MS) {
      this.points.reset();
      this.world.reset();
    }
    this.lastSeen = timeMs;
    return {
      ...hand,
      points: this.points.next(hand.points, timeMs),
      world: this.world.next(hand.world, timeMs),
    };
  }
}
