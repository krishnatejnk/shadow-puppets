/** The dog (or wolf). Original artwork, written as SVG path data. */
import { bodyFrame } from './frame';
import { drawForearm } from './handShadow';
import { pulse, type Puppet } from './puppet';

/** Skull, muzzle and ruff. The upper teeth hang from the muzzle. */
const HEAD = `
  M -0.10 0.30
  L -0.24 0.02 L -0.08 -0.04 L -0.22 -0.32 L 0.02 -0.34
  C 0.04 -0.68 0.22 -0.96 0.55 -1.05
  C 0.80 -1.13 1.02 -1.08 1.16 -0.93
  C 1.34 -0.85 1.62 -0.88 1.95 -0.92
  C 2.12 -0.95 2.27 -0.86 2.25 -0.73
  C 2.23 -0.62 2.10 -0.57 1.96 -0.58
  L 1.82 -0.55 L 1.76 -0.40 L 1.68 -0.53
  L 1.56 -0.52 L 1.51 -0.43 L 1.44 -0.51
  C 1.28 -0.49 1.14 -0.44 1.02 -0.36
  C 0.96 -0.16 0.82 0.08 0.55 0.22
  Z`;

/** Hinged at JAW_HINGE; drawn closed. */
const JAW = `
  M 0.88 -0.42
  C 1.10 -0.46 1.30 -0.47 1.46 -0.47
  L 1.52 -0.55 L 1.58 -0.47
  L 1.70 -0.47 L 1.77 -0.58 L 1.84 -0.46
  C 1.98 -0.46 2.00 -0.33 1.88 -0.28
  C 1.60 -0.17 1.32 -0.03 0.96 0.07
  C 0.76 0.12 0.66 -0.02 0.70 -0.18
  Z`;
const JAW_HINGE = { x: 0.98, y: -0.28 };

const TONGUE = `M 1.15 -0.42 C 1.45 -0.40 1.72 -0.42 1.92 -0.30 C 2.00 -0.20 1.86 -0.16 1.78 -0.24 C 1.62 -0.34 1.35 -0.30 1.15 -0.32 Z`;

/** Along the ear: x from base to tip. Across: palm units. */
const EAR = `M 0 -0.25 C 0.34 -0.25 0.70 -0.15 1.02 -0.01 C 0.76 0.06 0.42 0.18 0 0.26 Z`;
const EAR_HOLLOW = `M 0.24 -0.05 C 0.44 -0.11 0.64 -0.07 0.82 -0.015 C 0.62 0.03 0.46 0.07 0.24 0.07 Z`;

export const drawDog: Puppet = (ctx, input) => {
  const { points, unit, pxPerMetre, bottom, detail, seconds, jaw } = input;
  const frame = bodyFrame(input, 24, 0.7);
  drawForearm(ctx, points[0], frame.axis, (metres) => metres * pxPerMetre, bottom);

  // The ear follows the thumb.
  const root = frame.at(0.5, -0.88);
  const base = { x: points[2].x * 0.35 + root.x * 0.65, y: points[2].y * 0.35 + root.y * 0.65 };
  const dx = points[4].x - base.x;
  const dy = points[4].y - base.y;
  const length = Math.max(0.65 * unit, Math.min(1.15 * unit, Math.hypot(dx, dy) * 1.1));
  const flick = pulse(seconds, 4.7, 0.3, 1) * 0.12 * input.facing;
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.rotate(Math.atan2(dy, dx) + flick);
  ctx.scale(length, unit);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(EAR));
  ctx.fillStyle = `rgba(0, 0, 0, ${0.55 * detail})`;
  ctx.fill(new Path2D(EAR_HOLLOW));
  ctx.restore();

  frame.enter(ctx);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(HEAD));

  // The jaw swings down about its hinge as your pinky drops.
  ctx.save();
  ctx.translate(JAW_HINGE.x, JAW_HINGE.y);
  ctx.rotate(0.5 * jaw);
  ctx.translate(-JAW_HINGE.x, -JAW_HINGE.y);
  ctx.fill(new Path2D(JAW));
  if (jaw > 0.35) {
    ctx.globalAlpha = Math.min(1, (jaw - 0.35) * 3);
    ctx.fill(new Path2D(TONGUE));
  }
  ctx.restore();

  // A slit of light keeps the mouth readable when it is closed.
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.9 * detail * (1 - jaw)})`;
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(`M 1.10 -0.41 C 1.35 -0.48 1.60 -0.49 1.88 -0.52`));

  // Eye, with a lid that blinks, and a nostril.
  const lid = detail * (1 - pulse(seconds, 4.1, 0.18));
  ctx.fillStyle = '#000';
  if (lid > 0.02) {
    ctx.beginPath();
    ctx.ellipse(1.0, -0.76, 0.11, 0.07 * lid, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(1.03, -0.75, 0.035, 0.05 * lid, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(0, 0, 0, ${0.6 * detail})`;
  ctx.beginPath();
  ctx.ellipse(2.07, -0.76, 0.05, 0.03, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};
