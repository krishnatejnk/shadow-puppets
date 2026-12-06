import { describe, expect, it } from 'vitest';
import { slowPart } from '../src/debug/diagnose';

describe('slowPart', () => {
  const base = { screenFps: 60, trackingFps: 30, cameraFps: 30, detectMs: 12 };

  it('is content at full speed', () => {
    expect(slowPart(base)).toBe('frame rate is fine');
  });

  it('blames tracking when detection takes long, whatever else is low', () => {
    expect(slowPart({ screenFps: 13, trackingFps: 13, cameraFps: 30, detectMs: 70 })).toContain('hand tracking');
  });

  it('blames the camera when it delivers few frames', () => {
    expect(slowPart({ ...base, trackingFps: 13, cameraFps: 13 })).toContain('camera');
  });

  it('blames drawing when only the screen is slow to keep up', () => {
    expect(slowPart({ ...base, screenFps: 13, trackingFps: 13 })).toContain('drawing');
  });
});
