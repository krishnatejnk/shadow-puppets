export interface Timings {
  screenFps: number;
  trackingFps: number;
  cameraFps: number | null;
  detectMs: number;
  /** The browser is imitating a graphics chip on the processor. */
  software?: boolean;
}

/** Names the part that is holding the frame rate down. */
export function slowPart({ screenFps, trackingFps, cameraFps, detectMs, software }: Timings): string {
  if (trackingFps >= 24 && screenFps >= 24) return 'frame rate is fine';
  if (software) return 'slow part: no graphics chip; turn on graphics acceleration in the browser';
  if (detectMs > 40) return 'slow part: hand tracking';
  if (cameraFps !== null && cameraFps < 22) return 'slow part: the camera itself (often dim light)';
  if (screenFps < 24) return 'slow part: drawing, or the browser is throttling the page';
  return 'slow part: unclear';
}
