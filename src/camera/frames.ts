/** After this long without a frame callback, stop relying on them. */
const SILENT_MS = 500;

/**
 * Returns a test for "has the camera delivered a picture we have not read yet?".
 * A live video's `currentTime` follows the clock rather than its frames, so on
 * its own it would have the same picture read over and over.
 */
export function newFrames(video: HTMLVideoElement): (now: number) => boolean {
  let delivered = 0;
  let deliveredAt = -Infinity;
  let read = 0;
  let readTime = -1;

  if ('requestVideoFrameCallback' in video) {
    const onFrame = () => {
      delivered++;
      deliveredAt = performance.now();
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  }

  return (now) => {
    // Older browsers, or ones that stay quiet for a hidden video.
    if (now - deliveredAt > SILENT_MS) {
      if (video.currentTime === readTime) return false;
      readTime = video.currentTime;
      return true;
    }
    if (delivered === read) return false;
    read = delivered;
    return true;
  };
}
