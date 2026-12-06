export const MORPH_IN_MS = 450;
export const MORPH_OUT_MS = 350;

/**
 * Tracks the transition between the plain hand (0) and an animal (1). Changing
 * from one animal to another passes through the hand.
 */
export class Morph<Id extends string> {
  /** The animal being shown or left; null while there is only the hand. */
  shape: Id | null = null;
  progress = 0;
  private last: number | null = null;

  update(target: Id | null, now: number): void {
    const dt = this.last === null ? 0 : Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    if (target !== this.shape && this.progress === 0) this.shape = target;
    if (this.shape === null) return;
    this.progress =
      target === this.shape
        ? Math.min(1, this.progress + dt / MORPH_IN_MS)
        : Math.max(0, this.progress - dt / MORPH_OUT_MS);
    if (this.progress === 0 && target === null) this.shape = null;
  }
}
