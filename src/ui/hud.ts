import type { ShapeId } from '../shapes/registry';

const CARD_MS = 3200;

/** The quiet interface in the corners. Only touches the page when something changes. */
export class Hud {
  private readonly root = find<HTMLElement>('#hud');
  private readonly found = find<HTMLElement>('#found');
  private readonly hint = find<HTMLElement>('#hint');
  private readonly card = find<HTMLElement>('#card');
  private readonly cardName = find<HTMLElement>('#card strong');
  readonly soundButton = find<HTMLButtonElement>('#sound');
  readonly snapshotButton = find<HTMLButtonElement>('#snapshot');
  readonly recordButton = find<HTMLButtonElement>('#record');
  private cardTimer = 0;

  set visible(value: boolean) {
    this.root.hidden = !value;
  }

  setFound(label: string): void {
    setText(this.found, label);
  }

  setHint(text: string): void {
    setText(this.hint, text);
  }

  /** Shows how long the clip has run, or null when not recording. */
  setRecording(elapsedMs: number | null): void {
    const recording = elapsedMs !== null;
    this.recordButton.classList.toggle('recording', recording);
    setText(this.recordButton, recording ? `stop ${Math.floor(elapsedMs / 1000)}s` : 'record');
  }

  setSound(on: boolean): void {
    setText(this.soundButton, on ? 'sound on' : 'sound off');
    this.soundButton.setAttribute('aria-pressed', String(on));
  }

  celebrate(shape: ShapeId): void {
    this.cardName.textContent = shape;
    this.card.classList.add('shown');
    clearTimeout(this.cardTimer);
    this.cardTimer = window.setTimeout(() => this.card.classList.remove('shown'), CARD_MS);
  }
}

function find<T extends Element>(selector: string): T {
  return document.querySelector<T>(selector)!;
}

function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
