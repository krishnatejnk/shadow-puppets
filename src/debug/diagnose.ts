export interface Timings {
  screenFps: number;
  trackingFps: number;
  cameraFps: number | null;
  detectMs: number;
}

/** Names the part that is holding the frame rate down. */
export function slowPart({ screenFps, trackingFps, cameraFps, detectMs }: Timings): string {
  if (trackingFps >= 24 && screenFps >= 24) return 'frame rate is fine';
  if (detectMs > 40) return 'slow part: hand tracking';
  if (cameraFps !== null && cameraFps < 22) return 'slow part: the camera itself (often dim light)';
  if (screenFps < 24) return 'slow part: drawing, or the browser is throttling the page';
  return 'slow part: unclear';
}

/** The graphics chip the browser chose; laptops often have two. */
export function graphicsName(): string {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'no WebGL2';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  // "ANGLE (Vendor, Chip name (0x1234) Direct3D11 ..., D3D11)" -> "Chip name"
  return (name.match(/^ANGLE \([^,]+, (.+?)(?: \(0x[0-9A-Fa-f]+\))?(?: Direct3D.*|, [^,]*\))$/)?.[1] ?? name).slice(0, 60);
}
