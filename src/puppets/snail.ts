/** The snail. Original artwork: SVG path data plus a drawn spiral. */
import { bodyFrame } from './frame';
import { drawForearm, type Vec } from './handShadow';
import { pulse, type Puppet, type PuppetInput } from './puppet';

/** Foot and head; the shell sits on top. */
const BODY = `
  M -0.85 0.26
  C -0.40 0.02 0.10 -0.02 0.55 -0.18
  C 0.74 -0.52 0.92 -0.76 1.16 -0.70
  C 1.42 -0.64 1.48 -0.34 1.34 -0.14
  C 1.40 -0.04 1.38 0.02 1.28 0.04
  C 1.18 0.20 0.98 0.30 0.62 0.32
  C 0.12 0.40 -0.42 0.38 -0.85 0.26
  Z`;

const SHELL = `
  M 0.86 -0.52
  C 0.92 -1.00 0.60 -1.40 0.14 -1.40
  C -0.36 -1.40 -0.66 -1.02 -0.62 -0.58
  C -0.58 -0.18 -0.26 0.06 0.14 0.04
  C 0.54 0.02 0.82 -0.18 0.86 -0.52
  Z`;
const SPIRAL_CENTRE = { x: 0.08, y: -0.68 };

export const drawSnail: Puppet = (ctx, input) => {
  const { points, pxPerMetre, bottom, detail, seconds } = input;
  const frame = bodyFrame(input, 15, 0.7);
  drawForearm(ctx, points[0], frame.axis, (metres) => metres * pxPerMetre, bottom);

  // Antennae reach from the head to where your two fingertips are, and bob.
  drawAntenna(ctx, input, frame.at(1.02, -0.62), points[8], Math.sin(seconds * 2.1) * 0.05);
  drawAntenna(ctx, input, frame.at(1.22, -0.45), points[12], Math.sin(seconds * 2.6 + 1.7) * 0.05);

  frame.enter(ctx);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(BODY));
  ctx.fill(new Path2D(SHELL));

  // Light through the thin ridges of the shell.
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.8 * detail})`;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.055;
  ctx.beginPath();
  const turns = 2.2 * Math.PI * 2;
  for (let angle = 0.9; angle <= turns; angle += 0.15) {
    const radius = 0.045 * angle;
    const x = SPIRAL_CENTRE.x + Math.cos(angle) * radius;
    const y = SPIRAL_CENTRE.y + Math.sin(angle) * radius * 0.98;
    if (angle === 0.9) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // The seam between shell and foot, and a small mouth that opens now and then.
  ctx.lineWidth = 0.035;
  ctx.stroke(new Path2D(`M -0.42 -0.10 C -0.10 0.12 0.36 0.10 0.72 -0.20`));
  const open = pulse(seconds, 3.3, 0.6, 1);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.85 * detail})`;
  ctx.beginPath();
  ctx.moveTo(1.40, -0.20);
  ctx.quadraticCurveTo(1.26, -0.17 - 0.03 * open, 1.19, -0.24);
  ctx.quadraticCurveTo(1.27, -0.13 + 0.06 * open, 1.40, -0.17 + 0.06 * open);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

function drawAntenna(
  ctx: CanvasRenderingContext2D,
  { unit, detail, seconds }: PuppetInput,
  root: Vec,
  tip: Vec,
  bob: number,
): void {
  const end = { x: tip.x, y: tip.y + bob * unit };
  const bend = { x: (root.x + end.x) / 2, y: (root.y + end.y) / 2 - 0.16 * unit };
  const at = (t: number): Vec => ({
    x: (1 - t) ** 2 * root.x + 2 * (1 - t) * t * bend.x + t ** 2 * end.x,
    y: (1 - t) ** 2 * root.y + 2 * (1 - t) * t * bend.y + t ** 2 * end.y,
  });
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  const STEPS = 10;
  for (let i = 0; i < STEPS; i++) {
    const from = at(i / STEPS);
    const to = at((i + 1) / STEPS);
    ctx.lineWidth = (0.17 - 0.08 * (i / STEPS)) * unit;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(end.x, end.y, 0.14 * unit, 0, Math.PI * 2);
  ctx.fill();
  // The eye at the tip.
  const lid = detail * (1 - pulse(seconds, 4.4, 0.2));
  if (lid > 0.02) {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(end.x, end.y, 0.06 * unit, 0.06 * unit * lid, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
