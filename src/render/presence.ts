import type { HandFrame } from '../tracking/handFrame';
import { LOST_AFTER_MS } from '../tracking/smoother';

const FADE_IN_MS = 180;
const FADE_OUT_MS = 400;

/**
 * Keeps the shadow from blinking: it fades in, survives brief tracking gaps by
 * holding the last pose, then fades out.
 */
export class Presence {
  private hand: HandFrame | null = null;
  private lastSeen = -Infinity;
  private lastUpdate: number | null = null;
  private alpha = 0;

  update(hand: HandFrame | null, now: number): { hand: HandFrame | null; alpha: number } {
    // Cap the step so returning to a background tab does not jump.
    const dt = this.lastUpdate === null ? 0 : Math.min(100, now - this.lastUpdate);
    this.lastUpdate = now;
    if (hand) {
      this.hand = hand;
      this.lastSeen = now;
      this.alpha = Math.min(1, this.alpha + dt / FADE_IN_MS);
    } else if (now - this.lastSeen > LOST_AFTER_MS) {
      this.alpha = Math.max(0, this.alpha - dt / FADE_OUT_MS);
      if (this.alpha === 0) this.hand = null;
    }
    return { hand: this.hand, alpha: this.alpha };
  }
}
