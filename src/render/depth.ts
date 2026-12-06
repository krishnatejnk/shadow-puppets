/** Palm length of an adult hand in metres, wrist to middle knuckle. */
const PALM_METRES = 0.09;

/**
 * Softness of the shadow's edge, as a Gaussian sigma in fractions of the paper
 * height. A hand near the camera is a hand near the candle: bigger and blurrier.
 *
 * @param scale apparent hand size, in image heights per metre
 */
export function softnessFor(scale: number): number {
  const palm = scale * PALM_METRES;
  const t = Math.min(1, Math.max(0, (palm - 0.14) / (0.45 - 0.14)));
  return 0.0035 + (0.026 - 0.0035) * t * t * (3 - 2 * t);
}
