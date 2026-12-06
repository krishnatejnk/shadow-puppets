import type { ShapeId } from '../shapes/registry';
import { drawDog } from './dog';
import type { Puppet } from './puppet';
import { drawRabbit } from './rabbit';
import { drawSnail } from './snail';
import { drawSwan } from './swan';

export const PUPPETS: Record<ShapeId, Puppet> = {
  rabbit: drawRabbit,
  dog: drawDog,
  snail: drawSnail,
  swan: drawSwan,
};
