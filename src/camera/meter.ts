/** Measures what the camera itself delivers, separately from how fast we process it. */
export class CameraMeter {
  private samples: { time: number; frames: number }[] = [];
  private readonly canvas = document.createElement('canvas');
  private lightCheckedAt = -Infinity;
  private light: number | null = null;

  constructor(private readonly video: HTMLVideoElement) {
    this.canvas.width = 32;
    this.canvas.height = 24;
    // `presentedFrames` keeps counting even when a busy page misses callbacks.
    if ('requestVideoFrameCallback' in video) {
      const onFrame = (time: number, { presentedFrames }: VideoFrameCallbackMetadata) => {
        this.samples.push({ time, frames: presentedFrames });
        while (time - this.samples[0].time > 2000) this.samples.shift();
        video.requestVideoFrameCallback(onFrame);
      };
      video.requestVideoFrameCallback(onFrame);
    }
  }

  /** Frames per second from the camera, or null if the browser cannot say. */
  fps(): number | null {
    const first = this.samples[0];
    const last = this.samples.at(-1);
    if (!first || !last || last.time - first.time < 500) return null;
    return ((last.frames - first.frames) * 1000) / (last.time - first.time);
  }

  /**
   * Average brightness of the picture, 0..100, sampled once a second from a
   * thumbnail that is never shown.
   */
  brightness(now: number): number | null {
    if (now - this.lightCheckedAt < 1000 || this.video.readyState < 2) return this.light;
    this.lightCheckedAt = now;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
    const { data } = ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    let total = 0;
    for (let i = 0; i < data.length; i += 4) total += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    this.light = (total / (data.length / 4) / 255) * 100;
    return this.light;
  }
}

/** Below this the picture is too dim to track a hand well. */
export const DARK_BELOW = 18;
