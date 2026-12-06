import type { HandFrame } from '../tracking/handFrame';
import type { Features } from './features';
import { rabbitScore } from './rabbit';

export type ShapeId = 'rabbit';

export interface Shape {
  id: ShapeId;
  /** How much the hand looks like this shape, 0..1. */
  score(f: Features): number;
  /**
   * Which way the animal looks on screen: positive for right. Near zero means
   * unclear, and the previous answer is kept.
   */
  facing(hand: HandFrame): number;
}

export const SHAPES: Shape[] = [
  {
    id: 'rabbit',
    score: rabbitScore,
    // The rabbit looks toward the thumb side of the hand.
    facing: ({ points }) => (points[5].x - points[17].x) / (Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y) || 1),
  },
];
