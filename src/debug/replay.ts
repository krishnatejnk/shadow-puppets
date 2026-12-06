import type { PoseRecording } from './recorder';
import type { RawHand } from '../tracking/handFrame';

const files = import.meta.glob<PoseRecording>('../../tests/fixtures/*.json', { import: 'default' });

/** Recordings available, as `?replay=` values. */
export function listRecordings(): string[] {
  const counts = new Map<string, number>();
  return Object.keys(files)
    .map((path) => path.split('/').pop()!)
    .sort()
    .map((name) => {
      const label = name.split('-')[0];
      const index = counts.get(label) ?? 0;
      counts.set(label, index + 1);
      return `${label}:${index}`;
    });
}

export interface Replay {
  aspect: number;
  name: string;
  /** The recorded hand at this moment, looping. */
  at(now: number): RawHand;
}

/**
 * Dev only: plays a recording from tests/fixtures in place of the camera.
 * `?replay=dog` takes the first dog recording, `?replay=dog:1` the second.
 */
export async function loadReplay(spec: string): Promise<Replay | null> {
  const [label, index = '0'] = spec.split(':');
  const matches = Object.keys(files)
    .filter((path) => path.split('/').pop()!.startsWith(`${label}-`))
    .sort();
  const path = matches[Number(index)];
  if (!path) return null;

  const { frames, video } = await files[path]();
  const length = frames[frames.length - 1].t + 33;
  return {
    aspect: video.width / video.height,
    name: path.split('/').pop()!,
    at(now) {
      const t = now % length;
      let frame = frames[0];
      for (const candidate of frames) {
        if (candidate.t > t) break;
        frame = candidate;
      }
      return frame;
    },
  };
}
