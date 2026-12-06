import { unit as normalise, type Vec } from './handShadow';
import type { PuppetInput } from './puppet';

export interface BodyFrame {
  /** Puppet coordinates to mask pixels. */
  at(x: number, y: number): Vec;
  /** Makes the canvas draw directly in puppet coordinates. Pair with restore(). */
  enter(ctx: CanvasRenderingContext2D): void;
  /** Direction from the wrist to the middle knuckle. */
  axis: Vec;
}

/**
 * Puppet coordinates: origin at the wrist, one unit a palm length, y down, the
 * animal looking toward +x.
 *
 * @param nominal elevation in degrees of the hand's axis in the pose the artwork was drawn for
 * @param maxTilt how far in radians the artwork may rotate away from that
 */
export function bodyFrame({ points, unit, facing }: PuppetInput, nominal: number, maxTilt: number): BodyFrame {
  const wrist = points[0];
  const axis = normalise(points[9].x - wrist.x, points[9].y - wrist.y);
  const elevation = Math.atan2(-axis.y, axis.x * facing);
  const lift = Math.atan2(Math.sin(elevation - (nominal * Math.PI) / 180), Math.cos(elevation - (nominal * Math.PI) / 180));
  const tilt = -facing * Math.max(-maxTilt, Math.min(maxTilt, lift));
  const cos = Math.cos(tilt) * unit;
  const sin = Math.sin(tilt) * unit;
  return {
    axis,
    at: (x, y) => ({ x: wrist.x + x * facing * cos - y * sin, y: wrist.y + x * facing * sin + y * cos }),
    enter(ctx) {
      ctx.save();
      ctx.transform(facing * cos, facing * sin, -sin, cos, wrist.x, wrist.y);
    },
  };
}
