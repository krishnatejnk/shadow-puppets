import { describe, expect, it } from 'vitest';
import { slowPart } from '../src/debug/diagnose';
import { isSoftware } from '../src/tracking/graphics';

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

describe('software graphics', () => {
  it('is named as the cause when slow', () => {
    const slow = { screenFps: 14, trackingFps: 14, cameraFps: 15, detectMs: 66, software: true };
    expect(slowPart(slow)).toContain('graphics acceleration');
  });

  it('is told apart from real chips', () => {
    expect(isSoftware('Microsoft Basic Render Driver')).toBe(true);
    expect(isSoftware('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)')).toBe(true);
    expect(isSoftware('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(isSoftware('NVIDIA GeForce RTX 4060 Laptop GPU')).toBe(false);
    expect(isSoftware('Intel(R) Iris(R) Xe Graphics')).toBe(false);
    expect(isSoftware('Apple M2')).toBe(false);
  });
});
