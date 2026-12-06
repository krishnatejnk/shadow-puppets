/** The swan: head and beak at your pinch, neck down your arm to a body on the water. */
import { ramp } from '../shapes/features';
import { unit as normalise, type Vec } from './handShadow';
import { pulse, type Puppet } from './puppet';

/** The head is drawn this much larger than its path coordinates. */
const HEAD_SCALE = 1.18;

/** Head coordinates: origin mid-head, x along the beak, y down, in palm units. */
const HEAD = `M -0.34 -0.02 C -0.32 -0.22 -0.10 -0.27 0.08 -0.24 C 0.22 -0.21 0.30 -0.14 0.32 -0.04 L 0.30 0.12 C 0.14 0.22 -0.18 0.22 -0.34 -0.02 Z`;
const UPPER_BEAK = `M 0.22 -0.17 C 0.34 -0.25 0.42 -0.19 0.46 -0.12 C 0.66 -0.08 0.88 -0.01 0.98 0.07 C 0.82 0.10 0.50 0.08 0.24 0.06 Z`;
const LOWER_BEAK = `M 0.24 0.02 C 0.48 0.05 0.72 0.06 0.90 0.08 C 0.70 0.17 0.44 0.19 0.24 0.16 Z`;

/** Body coordinates: origin where the neck meets it, y down, tail toward -x. */
const BODY = `
  M 0.30 -0.05
  C 0.52 0.20 0.50 0.62 0.20 0.95
  L -2.30 0.95
  C -2.40 0.45 -2.55 0.10 -2.95 -0.28
  C -2.45 -0.22 -2.20 -0.12 -2.05 -0.02
  C -1.70 -0.52 -0.85 -0.58 -0.35 -0.22
  C -0.20 -0.12 0.00 -0.12 0.30 -0.05
  Z`;
const FEATHERS = `
  M -2.10 0.12 C -1.55 -0.30 -0.80 -0.26 -0.40 0.12
  M -2.30 0.34 C -1.75 0.06 -1.15 0.10 -0.75 0.38
  M -2.20 0.58 C -1.80 0.40 -1.45 0.44 -1.15 0.60`;

export const drawSwan: Puppet = (ctx, input) => {
  const { points, unit, bottom, facing, detail, seconds, features } = input;
  const mean = (indices: number[]): Vec => ({
    x: indices.reduce((sum, i) => sum + points[i].x, 0) / indices.length,
    y: indices.reduce((sum, i) => sum + points[i].y, 0) / indices.length,
  });

  // The beak points from the knuckles to the pinched tips.
  const knuckles = mean([5, 9]);
  const tips = mean([4, 8, 12]);
  const raw = normalise(tips.x - knuckles.x, tips.y - knuckles.y);
  const elevation = Math.max(-0.9, Math.min(0.5, Math.atan2(-raw.y, raw.x * facing)));
  const along = { x: facing * Math.cos(elevation), y: -Math.sin(elevation) };
  const down = { x: -along.y * facing, y: along.x * facing };
  const centre = { x: knuckles.x + (tips.x - knuckles.x) * 0.3, y: knuckles.y + (tips.y - knuckles.y) * 0.3 };
  const head = (x: number, y: number): Vec => ({
    x: centre.x + (along.x * x + down.x * y) * unit,
    y: centre.y + (along.y * x + down.y * y) * unit,
  });

  // Neck: an S from the back of the head, through your wrist, down to the body.
  const wrist = points[0];
  const breast = { x: wrist.x - facing * 0.15 * unit, y: Math.max(bottom - 0.75 * unit, wrist.y + 0.5 * unit) };
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  neck(ctx, head(-0.2, 0.02), { x: wrist.x - facing * 0.62 * unit, y: centre.y - 0.05 * unit }, {
    x: wrist.x - facing * 0.5 * unit,
    y: wrist.y - 0.5 * unit,
  }, wrist, 0.3 * unit, 0.34 * unit);
  neck(ctx, wrist, { x: wrist.x + facing * 0.42 * unit, y: wrist.y + 0.42 * unit }, {
    x: breast.x + facing * 0.2 * unit,
    y: breast.y - 0.4 * unit,
  }, breast, 0.34 * unit, 0.55 * unit);

  // The body rides low, bobbing as if on water.
  ctx.save();
  ctx.translate(breast.x, breast.y + Math.sin(seconds * 1.4) * 0.03 * unit);
  ctx.scale(facing * unit, unit);
  ctx.fill(new Path2D(BODY));
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.7 * detail})`;
  ctx.lineWidth = 0.05;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(FEATHERS));
  ctx.restore();

  // Loosen the pinch and the beak parts.
  const open = Math.max(ramp(features.tipSpread, 0.38, 0.55), pulse(seconds, 5.2, 0.35, 2) * 0.5);
  ctx.save();
  ctx.transform(along.x * unit, along.y * unit, down.x * unit, down.y * unit, centre.x, centre.y);
  ctx.scale(HEAD_SCALE, HEAD_SCALE);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(HEAD));
  ctx.fill(new Path2D(UPPER_BEAK));
  ctx.save();
  ctx.translate(0.24, 0.06);
  ctx.rotate(0.38 * open);
  ctx.translate(-0.24, -0.06);
  ctx.fill(new Path2D(LOWER_BEAK));
  ctx.restore();

  ctx.strokeStyle = `rgba(0, 0, 0, ${0.85 * detail})`;
  ctx.lineWidth = 0.028;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(`M 0.30 0.06 C 0.52 0.075 0.70 0.08 0.86 0.08`));
  const lid = detail * (1 - pulse(seconds, 3.9, 0.17));
  if (lid > 0.02) {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0.08, -0.08, 0.065, 0.055 * lid, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

/** A tapering cubic curve, as a run of round-ended strokes. */
function neck(
  ctx: CanvasRenderingContext2D,
  from: Vec,
  pull1: Vec,
  pull2: Vec,
  to: Vec,
  startWidth: number,
  endWidth: number,
): void {
  const at = (t: number): Vec => ({
    x: (1 - t) ** 3 * from.x + 3 * (1 - t) ** 2 * t * pull1.x + 3 * (1 - t) * t ** 2 * pull2.x + t ** 3 * to.x,
    y: (1 - t) ** 3 * from.y + 3 * (1 - t) ** 2 * t * pull1.y + 3 * (1 - t) * t ** 2 * pull2.y + t ** 3 * to.y,
  });
  ctx.lineCap = 'round';
  const STEPS = 18;
  for (let i = 0; i < STEPS; i++) {
    const a = at(i / STEPS);
    const b = at((i + 1) / STEPS);
    ctx.lineWidth = startWidth + (endWidth - startWidth) * (i / STEPS);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}
