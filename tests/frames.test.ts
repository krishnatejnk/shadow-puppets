import { describe, expect, it, vi } from 'vitest';
import { newFrames } from '../src/camera/frames';

function fakeVideo(withCallbacks: boolean) {
  let callback: (() => void) | null = null;
  const video = {
    currentTime: 0,
    ...(withCallbacks && { requestVideoFrameCallback: (next: () => void) => void (callback = next) }),
  };
  return { video: video as unknown as HTMLVideoElement, deliver: () => callback?.() };
}

describe('newFrames', () => {
  it('reads each delivered picture once, however fast the screen is', () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { video, deliver } = fakeVideo(true);
    const isNew = newFrames(video);
    deliver();
    expect(isNew(1001)).toBe(true);
    video.currentTime = 0.016; // the clock moves on, the picture does not
    expect(isNew(1017)).toBe(false);
    deliver();
    expect(isNew(1033)).toBe(true);
    vi.restoreAllMocks();
  });

  it('falls back to the video clock without frame callbacks', () => {
    const { video } = fakeVideo(false);
    const isNew = newFrames(video);
    expect(isNew(0)).toBe(true);
    expect(isNew(16)).toBe(false);
    video.currentTime = 0.033;
    expect(isNew(33)).toBe(true);
  });
});
