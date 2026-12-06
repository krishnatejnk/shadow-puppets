/**
 * The rabbit. Original artwork, written as SVG path data.
 *
 * Head coordinates: the origin is the wrist, one unit is a palm length, y points
 * down and the rabbit looks toward +x. The ears are placed from the index and
 * middle fingers, so they stay exactly where yours are.
 */
import { ramp } from '../shapes/features';
import { drawForearm, unit as normalise, type Vec } from './handShadow';
import { pulse, type Puppet, type PuppetInput } from './puppet';

/** `open` drops the lower lip, `twitch` bobs the nose. */
const head = (open: number, twitch: number) => `
  M -0.34 0.14
  C -0.32 -0.16 -0.51 -0.32 -0.51 -0.63
  C -0.51 -0.97 -0.27 -1.15 0.02 -1.13
  C 0.28 -1.11 0.43 -0.99 0.50 -0.84
  C 0.57 ${-0.77 + twitch} 0.71 ${-0.75 + twitch} 0.73 ${-0.63 + twitch}
  C 0.74 ${-0.56 + twitch} 0.70 ${-0.52 + twitch} 0.63 ${-0.51 + twitch}
  L 0.54 -0.49
  L 0.62 ${-0.485 + 0.17 * open}
  C 0.63 ${-0.37 + 0.13 * open} 0.52 ${-0.25 + 0.06 * open} 0.36 -0.25
  L 0.44 -0.14
  L 0.31 -0.12
  C 0.28 -0.03 0.32 0.06 0.37 0.14
  Z`;

/** Along the ear: x from 0 (base) to 1 (tip). Across: palm units. `flick` bends the tip. */
const ear = (flick: number) => `
  M 0 -0.10
  C 0.24 -0.11 0.46 -0.18 0.72 ${-0.155 + flick * 0.3}
  C 0.90 ${-0.135 + flick * 0.7} 1.02 ${-0.07 + flick} 1.02 ${flick}
  C 1.02 ${0.07 + flick} 0.90 ${0.115 + flick * 0.7} 0.72 ${0.125 + flick * 0.3}
  C 0.46 0.15 0.24 0.11 0 0.10
  Z`;

const EAR_SLIT = `M 0.28 0 C 0.46 -0.07 0.74 -0.075 0.90 -0.01 C 0.72 0.035 0.46 0.04 0.28 0 Z`;

/** Radians. */
const MIN_EAR_SPREAD = 0.3;

export const drawRabbit: Puppet = (ctx, input) => {
  const { points, unit, pxPerMetre, bottom, facing, detail, seconds, features } = input;
  const wrist = points[0];
  const axis = normalise(points[9].x - wrist.x, points[9].y - wrist.y);
  const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(axis.x, -axis.y)));
  /** Head coordinates to mask pixels. */
  const at = (x: number, y: number): Vec => ({
    x: wrist.x + (x * facing * Math.cos(tilt) - y * Math.sin(tilt)) * unit,
    y: wrist.y + (x * facing * Math.sin(tilt) + y * Math.cos(tilt)) * unit,
  });

  drawForearm(ctx, wrist, axis, (metres) => metres * pxPerMetre, bottom);

  const far = placeEar(input, at(-0.12, -0.9), 9, 12);
  const near = placeEar(input, at(0.14, -0.9), 5, 8);
  // Fingers held together would merge into one ear; keep a sliver of light between.
  const between = Math.atan2(Math.sin(near.angle - far.angle), Math.cos(near.angle - far.angle));
  const short = MIN_EAR_SPREAD - Math.abs(between);
  if (short > 0) {
    near.angle += (facing * short) / 2;
    far.angle -= (facing * short) / 2;
  }
  // Middle finger first: it is the far ear, behind the index finger's.
  drawEar(ctx, input, far, pulse(seconds, 5.3, 0.5, 2) * 0.08 * facing);
  drawEar(ctx, input, near, pulse(seconds, 7.9, 0.35) * -0.07 * facing);

  const twitch = pulse(seconds, 2.9, 0.45) * Math.sin(seconds * 40) * 0.022;
  // Loosen the thumb from your other fingers and the mouth opens.
  const open = Math.max(ramp(Math.min(features.gap(4, 16), features.gap(4, 20)), 0.25, 0.8), pulse(seconds, 6.1, 0.3, 4) * 0.4);

  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(tilt);
  ctx.scale(facing * unit, unit);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(head(open, twitch)));

  // Whiskers: fine dark strands beyond the nose.
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.022;
  ctx.stroke(
    new Path2D(`
      M 0.60 ${-0.60 + twitch} Q 0.84 -0.74 1.04 ${-0.75 + twitch * 3}
      M 0.62 ${-0.57 + twitch} Q 0.86 -0.60 1.08 ${-0.56 + twitch * 3}
      M 0.59 ${-0.54 + twitch} Q 0.80 -0.48 0.97 ${-0.37 + twitch * 3}`),
  );

  // Light shines through the eye and along the mouth.
  const lid = detail * (1 - pulse(seconds, 3.7, 0.16));
  ctx.fillStyle = '#000';
  if (lid > 0.02) {
    ctx.beginPath();
    ctx.ellipse(0.16, -0.77, 0.092, 0.085 * lid, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(0.18, -0.765, 0.042, 0.045 * lid, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.85 * detail})`;
  ctx.lineWidth = 0.028;
  ctx.stroke(new Path2D(`M 0.55 -0.49 Q 0.45 -0.47 0.39 -0.52`));
  ctx.restore();
};

interface Ear {
  base: Vec;
  angle: number;
  length: number;
}

function placeEar({ points, unit }: PuppetInput, root: Vec, knuckle: number, tip: number): Ear {
  // Rooted between the knuckle and the head, so it never floats free.
  const base = {
    x: points[knuckle].x * 0.65 + root.x * 0.35,
    y: points[knuckle].y * 0.65 + root.y * 0.35,
  };
  const dx = points[tip].x - base.x;
  const dy = points[tip].y - base.y;
  // A little longer than the finger: rabbit ears need the length to read.
  const length = Math.max(0.9 * unit, Math.min(1.75 * unit, Math.hypot(dx, dy) * 1.22));
  return { base, angle: Math.atan2(dy, dx), length };
}

function drawEar(ctx: CanvasRenderingContext2D, { unit, detail }: PuppetInput, { base, angle, length }: Ear, flick: number): void {
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.rotate(angle);
  ctx.scale(length, unit);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(ear(flick)));
  // Thin skin inside the ear lets some light through.
  ctx.fillStyle = `rgba(0, 0, 0, ${0.6 * detail})`;
  ctx.fill(new Path2D(EAR_SLIT));
  ctx.restore();
}
