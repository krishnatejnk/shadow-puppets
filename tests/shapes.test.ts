import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PoseRecording } from '../src/debug/recorder';
import { Morph, MORPH_IN_MS, MORPH_OUT_MS } from '../src/puppets/morph';
import { jawOpening } from '../src/shapes/dog';
import { features } from '../src/shapes/features';
import { Recognizer } from '../src/shapes/recognizer';
import { SHAPES } from '../src/shapes/registry';
import { ShapeTracker } from '../src/shapes/stateMachine';
import { toHandFrame, type RawHand } from '../src/tracking/handFrame';
import { HandSmoother } from '../src/tracking/smoother';

const dir = new URL('./fixtures/', import.meta.url);
const recordings = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => ({ name, ...(JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as PoseRecording) }));
const animals = recordings.filter((r) => r.label !== 'relaxed');

const same = (hand: RawHand): RawHand => hand;

const mirrored = (hand: RawHand): RawHand => ({
  ...hand,
  landmarks: hand.landmarks.map((p) => ({ ...p, x: 1 - p.x })),
  worldLandmarks: hand.worldLandmarks.map((p) => ({ ...p, x: -p.x })),
});

/** Runs a recording through the same steps as the app. */
function play({ frames, video }: PoseRecording, change = same) {
  const smoother = new HandSmoother();
  const recognizer = new Recognizer();
  return frames.map((frame) => {
    const hand = smoother.next(toHandFrame(change(frame), video.width / video.height), frame.t);
    return { t: frame.t, ...recognizer.update(hand, frame.t) };
  });
}

describe('shapes on your recordings', () => {
  it('has a recording of every animal and of a relaxed hand', () => {
    const labels = new Set(recordings.map((r) => r.label));
    expect([...labels].sort()).toEqual([...SHAPES.map((shape) => shape.id), 'relaxed'].sort());
  });

  it.each(animals)('recognises $name quickly and holds it', (recording) => {
    const seen = play(recording);
    const first = seen.findIndex((s) => s.shape !== null);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(seen[first].t).toBeLessThan(600);
    expect(new Set(seen.slice(first).map((s) => s.shape))).toEqual(new Set([recording.label]));
  });

  it.each(recordings)('never mistakes $name for another animal, on either hand', (recording) => {
    for (const change of [same, mirrored]) {
      for (const { shape } of play(recording, change)) expect([null, recording.label]).toContain(shape);
      // Frame by frame, no other shape comes close enough to trigger.
      for (const frame of recording.frames) {
        const f = features(toHandFrame(change(frame), recording.video.width / recording.video.height));
        for (const shape of SHAPES) {
          if (shape.id !== recording.label) expect(shape.score(f), shape.id).toBeLessThan(0.7);
        }
      }
    }
  });

  it.each(animals)('turns around when $name is mirrored', (recording) => {
    const facing = play(recording).at(-1)!.facing;
    const flipped = play(recording, mirrored).at(-1)!;
    expect(flipped.shape).toBe(recording.label);
    expect(flipped.facing).toBe(-facing);
  });
});

describe('dog jaw', () => {
  it.each(recordings.filter((r) => r.label === 'dog'))('goes from closed to wide open in $name', ({ frames, video }) => {
    const openings = frames.map((frame) => jawOpening(toHandFrame(frame, video.width / video.height)));
    expect(Math.min(...openings)).toBeLessThan(0.15);
    expect(Math.max(...openings)).toBeGreaterThan(0.5);
  });
});

describe('ShapeTracker', () => {
  const run = (tracker: ShapeTracker<'a' | 'b'>, scores: Record<'a' | 'b', number>, from: number, ms: number) => {
    for (let t = from; t <= from + ms; t += 20) tracker.update(scores, t);
    return tracker.active;
  };

  it('needs a steady score to enter, and ignores a blip', () => {
    const tracker = new ShapeTracker<'a' | 'b'>();
    expect(run(tracker, { a: 0, b: 0 }, 0, 100)).toBeNull();
    expect(run(tracker, { a: 1, b: 0 }, 120, 200)).toBeNull();
    expect(run(tracker, { a: 0, b: 0 }, 340, 300)).toBeNull();
    expect(run(tracker, { a: 1, b: 0 }, 660, 500)).toBe('a');
  });

  it('survives a brief dip but lets go when the shape is gone', () => {
    const tracker = new ShapeTracker<'a' | 'b'>();
    run(tracker, { a: 1, b: 0 }, 0, 600);
    expect(run(tracker, { a: 0, b: 0 }, 620, 120)).toBe('a');
    expect(run(tracker, { a: 1, b: 0 }, 760, 300)).toBe('a');
    expect(run(tracker, { a: 0, b: 0 }, 1080, 600)).toBeNull();
  });

  it('switches animals only for a clear leader', () => {
    const tracker = new ShapeTracker<'a' | 'b'>();
    run(tracker, { a: 0.8, b: 0 }, 0, 600);
    expect(run(tracker, { a: 0.8, b: 0.9 }, 620, 800)).toBe('a');
    expect(run(tracker, { a: 0.5, b: 0.95 }, 1440, 800)).toBe('b');
  });
});

describe('Morph', () => {
  it('passes through the plain hand between animals', () => {
    const morph = new Morph<'a' | 'b'>();
    let now = 0;
    const run = (target: 'a' | 'b' | null, ms: number) => {
      for (const end = now + ms; now < end; ) morph.update(target, (now += 10));
    };
    morph.update('a', now);
    run('a', MORPH_IN_MS + 20);
    expect([morph.shape, morph.progress]).toEqual(['a', 1]);
    run('b', MORPH_OUT_MS / 2);
    expect(morph.shape).toBe('a');
    run('b', MORPH_OUT_MS + MORPH_IN_MS);
    expect([morph.shape, morph.progress]).toEqual(['b', 1]);
    run(null, MORPH_OUT_MS + 20);
    expect([morph.shape, morph.progress]).toEqual([null, 0]);
  });
});
