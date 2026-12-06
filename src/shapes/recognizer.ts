import type { HandFrame } from '../tracking/handFrame';
import { features } from './features';
import { SHAPES, type ShapeId } from './registry';
import { ShapeTracker } from './stateMachine';

/** After this long without a hand, forget which animal it was. */
const FORGET_AFTER_MS = 650;
/** The facing must be at least this clear before the animal turns around. */
const FLIP_MARGIN = 0.15;

export interface Recognition {
  shape: ShapeId | null;
  /** 1 = looking right, -1 = looking left. */
  facing: 1 | -1;
}

/** Feed it each processed camera frame; it says which animal the hand is making. */
export class Recognizer {
  readonly tracker = new ShapeTracker<ShapeId>();
  private facing: 1 | -1 = 1;
  private lastSeen = -Infinity;

  update(hand: HandFrame | null, now: number): Recognition {
    if (!hand) {
      // Keep the answer through short dropouts so the puppet can fade as itself.
      if (now - this.lastSeen > FORGET_AFTER_MS) this.tracker.reset();
      return { shape: this.tracker.active, facing: this.facing };
    }
    this.lastSeen = now;

    const f = features(hand);
    const scores = Object.fromEntries(SHAPES.map((s) => [s.id, s.score(f)])) as Record<ShapeId, number>;
    const before = this.tracker.active;
    const active = this.tracker.update(scores, now);

    const shape = SHAPES.find((s) => s.id === active);
    if (shape) {
      const toward = shape.facing(hand);
      // Take the new animal's facing at once; afterwards only a clear turn flips it.
      if (active !== before || Math.abs(toward) > FLIP_MARGIN) {
        if (toward !== 0) this.facing = toward > 0 ? 1 : -1;
      }
    }
    return { shape: active, facing: this.facing };
  }
}
