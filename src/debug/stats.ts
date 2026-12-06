/** Events per second over the last second. */
export class Rate {
  private times: number[] = [];

  tick(now: number): void {
    this.times.push(now);
  }

  perSecond(now: number): number {
    while (this.times.length && now - this.times[0] > 1000) this.times.shift();
    return this.times.length;
  }
}
