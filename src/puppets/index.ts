import type { ShapeId } from '../shapes/registry';
import type { Puppet } from './puppet';
import { drawRabbit } from './rabbit';

export const PUPPETS: Record<ShapeId, Puppet> = {
  rabbit: drawRabbit,
};
