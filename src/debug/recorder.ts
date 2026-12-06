import type { RawHand } from '../tracking/handFrame';
import type { PoseLabel } from './poses';

const COUNTDOWN_MS = 3000;
const RECORD_MS = 2000;

export interface PoseRecording {
  label: PoseLabel;
  recordedAt: string;
  video: { width: number; height: number };
  frames: (RawHand & { t: number })[];
}

/**
 * Records landmark numbers (never images) for a couple of seconds, after a
 * countdown that gives you time to form the shape.
 */
export class PoseRecorder {
  label: PoseLabel = 'rabbit';
  private startsAt: number | null = null;
  private frames: PoseRecording['frames'] = [];
  private message = '';

  start(now: number): void {
    if (this.startsAt !== null) return;
    this.startsAt = now + COUNTDOWN_MS;
    this.frames = [];
    this.message = '';
  }

  /** Call once per processed video frame. */
  add(hand: RawHand | null, now: number): void {
    if (this.startsAt === null || now < this.startsAt || now >= this.startsAt + RECORD_MS) return;
    if (hand) this.frames.push({ t: Math.round(now - this.startsAt), ...hand });
  }

  /** Call once per rendered frame; saves when the recording window closes. */
  update(now: number, video: HTMLVideoElement): void {
    if (this.startsAt === null || now < this.startsAt + RECORD_MS) return;
    this.startsAt = null;
    if (!this.frames.length) {
      this.message = 'no hand seen, nothing saved';
      return;
    }
    const recording: PoseRecording = {
      label: this.label,
      recordedAt: new Date().toISOString(),
      video: { width: video.videoWidth, height: video.videoHeight },
      frames: this.frames,
    };
    this.message = 'saving…';
    save(recording).then(
      (where) => (this.message = `saved ${recording.frames.length} frames to ${where}`),
      () => (this.message = 'saving failed'),
    );
  }

  status(now: number): string {
    if (this.startsAt === null) return this.message || 'press C to record';
    if (now < this.startsAt) return `get ready… ${Math.ceil((this.startsAt - now) / 1000)}`;
    return `RECORDING ${this.frames.length} frames`;
  }
}

/** Writes into tests/fixtures on the dev server; elsewhere downloads the file. */
async function save(recording: PoseRecording): Promise<string> {
  const body = JSON.stringify(recording);
  if (import.meta.env.DEV) {
    const response = await fetch('/__fixtures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (response.ok) return ((await response.json()) as { file: string }).file;
  }
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${recording.label}-${Date.now()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return `your downloads (${link.download})`;
}
