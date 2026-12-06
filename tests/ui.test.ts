import { describe, expect, it } from 'vitest';
import { pickFormat } from '../src/export/clip';
import { fileName } from '../src/export/save';
import { SHAPES, type ShapeId } from '../src/shapes/registry';
import { Discoveries } from '../src/ui/discoveries';
import { hintFor, HOW_TO } from '../src/ui/hints';

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('Discoveries', () => {
  it('counts each animal once and remembers it', () => {
    const store = memoryStore();
    const first = new Discoveries(store);
    expect(first.label).toBe('found 0/4');
    expect(first.add('dog')).toBe(true);
    expect(first.add('dog')).toBe(false);
    expect(new Discoveries(store).label).toBe('found 1/4');
  });

  it('ignores damaged or unknown saved data', () => {
    for (const saved of ['not json', '{"a":1}', '["unicorn"]']) {
      expect(new Discoveries(memoryStore({ 'shadow-puppets.found': saved })).found.size).toBe(0);
    }
  });

  it('works when storage refuses or is missing', () => {
    const broken = memoryStore();
    broken.setItem = () => {
      throw new Error('full');
    };
    for (const store of [broken, null]) {
      const discoveries = new Discoveries(store);
      expect(discoveries.add('swan')).toBe(true);
      expect(discoveries.found.has('swan')).toBe(true);
    }
  });

  it('can start over', () => {
    const store = memoryStore();
    new Discoveries(store).add('snail');
    new Discoveries(store).reset();
    expect(new Discoveries(store).found.size).toBe(0);
  });
});

describe('hintFor', () => {
  const base = { found: new Set<ShapeId>(), shape: null, handMissingMs: 0, dark: false, now: 0 };

  it('teaches only the animals not yet found, taking turns', () => {
    const found = new Set<ShapeId>(['rabbit', 'snail']);
    const seen = new Set([0, 7000, 14000, 21000].map((now) => hintFor({ ...base, found, now })));
    expect(seen).toEqual(new Set([HOW_TO.dog, HOW_TO.swan]));
  });

  it('stays out of the way while a puppet is showing', () => {
    expect(hintFor({ ...base, shape: 'dog' })).toBe('');
  });

  it('asks for a hand, or for light, when nothing is seen', () => {
    expect(hintFor({ ...base, handMissingMs: 6000 })).toContain('camera');
    expect(hintFor({ ...base, handMissingMs: 6000, dark: true })).toContain('light');
  });

  it('says so when all are found', () => {
    expect(hintFor({ ...base, found: new Set(SHAPES.map((s) => s.id)) })).toContain('all four');
  });
});

describe('exports', () => {
  it('prefers MP4 and falls back to WebM', () => {
    expect(pickFormat(() => true)).toMatch(/^video\/mp4/);
    expect(pickFormat((type) => type.startsWith('video/webm'))).toBe('video/webm;codecs=vp9');
    expect(pickFormat(() => false)).toBeNull();
  });

  it('names files after the animal', () => {
    expect(fileName('rabbit', 'png')).toMatch(/^shadow-rabbit-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/);
    expect(fileName(null, 'mp4', new Date(2026, 0, 5, 9, 3, 7))).toBe('shadow-hand-2026-01-05-09-03-07.mp4');
  });
});
