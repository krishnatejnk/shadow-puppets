import type { Features } from '../shapes/features';
import type { Vec } from './handShadow';

/** Everything a puppet needs to draw itself where the hand is. */
export interface PuppetInput {
  /** The 21 landmarks in mask pixels. */
  points: Vec[];
  features: Features;
  /** How far the dog's jaw is open, 0..1, from the pinky. */
  jaw: number;
  /** Palm length in mask pixels; puppets are measured in these. */
  unit: number;
  pxPerMetre: number;
  /** Mask height; the arm must run off below it. */
  bottom: number;
  /** 1 = looking right, -1 = looking left. */
  facing: 1 | -1;
  /** How much of the eye and other cut-outs to show, 0..1. */
  detail: number;
  seconds: number;
}

/**
 * Draws onto a black mask: white blocks the light, black lets it through. The
 * context's fill style is white on entry.
 */
export type Puppet = (ctx: CanvasRenderingContext2D, input: PuppetInput) => void;

/** Brief repeating events such as a blink: 0 normally, rising to 1 and back. */
export function pulse(seconds: number, every: number, lasting: number, offset = 0): number {
  const phase = (((seconds + offset) % every) + every) % every;
  return phase < lasting ? Math.sin((phase / lasting) * Math.PI) : 0;
}
