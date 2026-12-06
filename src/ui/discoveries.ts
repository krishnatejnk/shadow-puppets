import { SHAPES, type ShapeId } from '../shapes/registry';

const KEY = 'shadow-puppets.found';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Which animals this browser has made so far. Storage may be unavailable. */
export class Discoveries {
  readonly found = new Set<ShapeId>();

  constructor(private readonly store: Store | null) {
    try {
      const saved: unknown = JSON.parse(store?.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) {
        for (const { id } of SHAPES) if (saved.includes(id)) this.found.add(id);
      }
    } catch {
      // Unreadable or damaged: start from nothing.
    }
  }

  /** Returns true the first time an animal is added. */
  add(id: ShapeId): boolean {
    if (this.found.has(id)) return false;
    this.found.add(id);
    try {
      this.store?.setItem(KEY, JSON.stringify([...this.found]));
    } catch {
      // Private mode or full: remembered for this visit only.
    }
    return true;
  }

  reset(): void {
    this.found.clear();
    try {
      this.store?.removeItem(KEY);
    } catch {
      // Nothing to clear.
    }
  }

  get label(): string {
    return `found ${this.found.size}/${SHAPES.length}`;
  }
}

/** `localStorage`, or null where merely touching it throws. */
export function browserStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
