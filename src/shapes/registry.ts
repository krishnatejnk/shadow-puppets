import type { HandFrame } from '../tracking/handFrame';
import { dogScore } from './dog';
import type { Features } from './features';
import { rabbitScore } from './rabbit';
import { snailScore } from './snail';
import { swanScore } from './swan';

export type ShapeId = 'rabbit' | 'dog' | 'snail' | 'swan';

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

/** Horizontal distance between two landmarks, in on-screen palm lengths. */
function across({ points }: HandFrame, from: number, to: number): number {
  const palm = Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y) || 1;
  return (points[to].x - points[from].x) / palm;
}

export const SHAPES: Shape[] = [
  // The rabbit looks toward the thumb side of the hand.
  { id: 'rabbit', score: rabbitScore, facing: (hand) => across(hand, 17, 5) },
  // The others look where the fingers point.
  { id: 'dog', score: dogScore, facing: (hand) => across(hand, 0, 12) },
  { id: 'snail', score: snailScore, facing: (hand) => (across(hand, 0, 8) + across(hand, 0, 12)) / 2 },
  { id: 'swan', score: swanScore, facing: (hand) => (across(hand, 5, 8) + across(hand, 9, 12)) / 2 },
];
