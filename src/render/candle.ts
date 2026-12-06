/** The flame at one instant. Offsets are fractions of the paper's height. */
export interface Candle {
  dx: number;
  dy: number;
  /** Brightness around 1. */
  intensity: number;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth random wobble in -1..1. */
function noise(t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1;
}

/**
 * Layered slow sway and quick flutter, with the occasional gutter.
 *
 * @param amount 1 for normal flicker; lower for reduced motion
 */
export function candleAt(seconds: number, amount = 1): Candle {
  const sway = noise(seconds * 1.3);
  const flutter = noise(seconds * 7.1 + 40);
  const gutter = Math.max(0, noise(seconds * 0.45 + 90) - 0.55) * noise(seconds * 11 + 7);
  return {
    dx: amount * (0.012 * sway + 0.004 * flutter),
    dy: amount * (0.008 * noise(seconds * 1.7 + 13) + 0.004 * noise(seconds * 8.3 + 71)),
    intensity: 1 + amount * (0.035 * sway + 0.025 * flutter + 0.09 * gutter),
  };
}
