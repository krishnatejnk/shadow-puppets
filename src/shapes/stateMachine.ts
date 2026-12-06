export const TIMING = {
  /** Time constant for averaging scores. */
  smoothMs: 100,
  enterScore: 0.7,
  enterMs: 250,
  exitScore: 0.45,
  exitMs: 200,
  /** How far a different animal must lead before replacing the current one. */
  switchLead: 0.2,
};

/**
 * Turns noisy per-frame scores into a steady "which animal is this". All
 * timings are in milliseconds, so behaviour does not depend on the frame rate.
 */
export class ShapeTracker<Id extends string> {
  active: Id | null = null;
  private readonly scores = new Map<Id, number>();
  private last: number | null = null;
  private candidate: { id: Id; since: number } | null = null;
  private weakSince: number | null = null;

  update(raw: Record<Id, number>, now: number): Id | null {
    const dt = this.last === null ? 0 : Math.max(0, now - this.last);
    this.last = now;
    const blend = 1 - Math.exp(-dt / TIMING.smoothMs);
    let best: Id | null = null;
    for (const id of Object.keys(raw) as Id[]) {
      const previous = this.scores.get(id) ?? 0;
      this.scores.set(id, previous + (raw[id] - previous) * blend);
      if (best === null || this.score(id) > this.score(best)) best = id;
    }

    const current = this.active === null ? 0 : this.score(this.active);
    const challenger =
      best !== null &&
      best !== this.active &&
      this.score(best) > TIMING.enterScore &&
      (this.active === null || this.score(best) - current >= TIMING.switchLead)
        ? best
        : null;

    if (challenger === null) {
      this.candidate = null;
    } else {
      if (this.candidate?.id !== challenger) this.candidate = { id: challenger, since: now };
      if (now - this.candidate.since >= TIMING.enterMs) {
        this.active = challenger;
        this.candidate = null;
        this.weakSince = null;
        return this.active;
      }
    }

    if (this.active !== null && current < TIMING.exitScore) {
      this.weakSince ??= now;
      if (now - this.weakSince >= TIMING.exitMs) {
        this.active = null;
        this.weakSince = null;
      }
    } else {
      this.weakSince = null;
    }
    return this.active;
  }

  score(id: Id): number {
    return this.scores.get(id) ?? 0;
  }

  reset(): void {
    this.active = null;
    this.scores.clear();
    this.last = null;
    this.candidate = null;
    this.weakSince = null;
  }
}
