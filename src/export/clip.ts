export const CLIP_MAX_MS = 8000;

// MP4 first: it plays everywhere people are likely to share to.
const FORMATS = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function pickFormat(supported: (type: string) => boolean): string | null {
  return FORMATS.find(supported) ?? null;
}

export function clipFormat(): string | null {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  return pickFormat((type) => MediaRecorder.isTypeSupported(type));
}

export interface Clip {
  stop(): void;
  /** Resolves when recording ends, by `stop` or at the time limit. */
  done: Promise<{ blob: Blob; extension: string }>;
  startedAt: number;
}

/** Records the canvas only: no interface, and never the camera. */
export function recordClip(canvas: HTMLCanvasElement, format: string): Clip {
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 6_000_000 });
  const parts: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) parts.push(event.data);
  };
  const stop = () => {
    if (recorder.state !== 'inactive') recorder.stop();
  };
  const limit = setTimeout(stop, CLIP_MAX_MS);
  const done = new Promise<{ blob: Blob; extension: string }>((resolve, reject) => {
    const finish = () => {
      clearTimeout(limit);
      stream.getTracks().forEach((track) => track.stop());
    };
    recorder.onstop = () => {
      finish();
      const type = format.split(';')[0];
      if (!parts.length) return reject(new Error('nothing was recorded'));
      resolve({ blob: new Blob(parts, { type }), extension: type === 'video/mp4' ? 'mp4' : 'webm' });
    };
    recorder.onerror = () => {
      finish();
      reject(new Error('recording failed'));
    };
  });
  recorder.start(500);
  return { stop, done, startedAt: performance.now() };
}
