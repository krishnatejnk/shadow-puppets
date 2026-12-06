let cached: string | undefined;

/** The browser's full description of the graphics chip it chose; laptops often have two. */
function renderer(): string {
  if (cached !== undefined) return cached;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return (cached = 'no WebGL2');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  cached = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return cached;
}

/** Short name for the debug view. */
export function graphicsName(): string {
  // "ANGLE (Vendor, Chip name (0x1234) Direct3D11 ..., D3D11)" -> "Chip name"
  const full = renderer();
  const chip = full.match(/^ANGLE \([^,]+, (.+?)(?: \(0x[0-9A-Fa-f]+\))?(?: Direct3D.*|, [^,]*\))$/)?.[1];
  return (chip ?? full).slice(0, 60);
}

/**
 * True when the "graphics chip" is really the processor imitating one, which
 * browsers fall back to when graphics acceleration is off or unavailable.
 */
export function isSoftware(name: string): boolean {
  return /basic render|swiftshader|llvmpipe|softpipe|software/i.test(name);
}

export const softwareGraphics = (): boolean => isSoftware(renderer());
