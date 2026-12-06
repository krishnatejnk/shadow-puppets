import type { HandFrame } from '../tracking/handFrame';

export interface Vec {
  x: number;
  y: number;
}

// Half-widths in metres at each joint, base to tip, for an adult hand.
const FINGERS: { joints: number[]; radii: number[] }[] = [
  { joints: [1, 2, 3, 4], radii: [0.018, 0.0128, 0.011, 0.0092] },
  { joints: [5, 6, 7, 8], radii: [0.0112, 0.0098, 0.0088, 0.0076] },
  { joints: [9, 10, 11, 12], radii: [0.0114, 0.01, 0.009, 0.0078] },
  { joints: [13, 14, 15, 16], radii: [0.0108, 0.0095, 0.0086, 0.0075] },
  { joints: [17, 18, 19, 20], radii: [0.01, 0.0085, 0.0076, 0.0066] },
];
const PALM_EDGE = 0.0125;
const WRIST = 0.029;
const ELBOW = 0.045;

/** Bone pairs that stay rigid however the fingers move, used to judge size. */
const RIGID: [number, number][] = [[0, 5], [0, 9], [0, 13], [0, 17], [5, 17]];

/**
 * How big the hand appears: image heights per metre of real hand. The world
 * points share the camera's orientation, so comparing the two in x/y is not
 * fooled by tilting the hand.
 */
export function apparentScale(hand: HandFrame): number {
  let image = 0;
  let world = 0;
  for (const [a, b] of RIGID) {
    image += Math.hypot(hand.points[a].x - hand.points[b].x, hand.points[a].y - hand.points[b].y);
    world += Math.hypot(hand.world[a].x - hand.world[b].x, hand.world[a].y - hand.world[b].y);
  }
  return world > 1e-6 ? image / world : 0;
}

/**
 * Fills the hand and forearm as one solid shape.
 *
 * @param points the 21 landmarks in canvas pixels
 * @param pxPerMetre apparent size in the same pixels
 * @param bottom the canvas y the forearm must reach beyond
 */
export function drawHandShadow(
  ctx: CanvasRenderingContext2D,
  points: Vec[],
  pxPerMetre: number,
  bottom: number,
): void {
  const r = (metres: number) => metres * pxPerMetre;
  const wrist = points[0];
  const axis = unit(points[9].x - wrist.x, points[9].y - wrist.y);
  const side = { x: -axis.y, y: axis.x };

  drawForearm(ctx, wrist, axis, r, bottom);

  // Palm: the wrist (given its width), thumb base and knuckles. Which wrist
  // corner is on the thumb side depends on the hand and which way it faces.
  const towardThumb = Math.sign((points[1].x - wrist.x) * side.x + (points[1].y - wrist.y) * side.y) || 1;
  const corner = (sign: number) => ({
    x: wrist.x + side.x * sign * towardThumb * r(WRIST * 0.75),
    y: wrist.y + side.y * sign * towardThumb * r(WRIST * 0.75),
  });
  const palm = [corner(1), points[1], points[2], points[5], points[9], points[13], points[17], corner(-1)];
  roundedOutline(ctx, palm, r(PALM_EDGE));

  for (const { joints, radii } of FINGERS) {
    for (let i = 0; i < joints.length - 1; i++) {
      capsule(ctx, points[joints[i]], points[joints[i + 1]], r(radii[i]), r(radii[i + 1]));
    }
  }
}

/** A curve from the wrist that leaves along the hand's axis and drops off the bottom. */
export function drawForearm(
  ctx: CanvasRenderingContext2D,
  wrist: Vec,
  axis: Vec,
  r: (metres: number) => number,
  bottom: number,
): void {
  // Never let the arm leave the wrist heading upwards, or it would cross the hand.
  const back = unit(-axis.x, Math.max(-axis.y, 0.15));
  const control = { x: wrist.x + back.x * r(0.14), y: wrist.y + back.y * r(0.14) };
  const end = {
    x: control.x + back.x * r(0.08),
    y: Math.max(bottom, control.y) + r(ELBOW) * 2,
  };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * wrist.x + 2 * (1 - t) * t * control.x + t ** 2 * end.x,
    y: (1 - t) ** 2 * wrist.y + 2 * (1 - t) * t * control.y + t ** 2 * end.y,
  });
  const width = (t: number) => r(WRIST + (ELBOW - WRIST) * Math.min(1, t * 1.4));
  const STEPS = 14;
  for (let i = 0; i < STEPS; i++) {
    const a = i / STEPS;
    const b = (i + 1) / STEPS;
    capsule(ctx, at(a), at(b), width(a), width(b));
  }
}

/**
 * Fills a smooth closed curve through the points (Catmull-Rom), padded outward
 * by `pad`, so the palm has no straight edges or corners.
 */
function roundedOutline(ctx: CanvasRenderingContext2D, points: Vec[], pad: number): void {
  const n = points.length;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < n; i++) {
    const [before, from, to, after] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    ctx.bezierCurveTo(
      from.x + (to.x - before.x) / 8,
      from.y + (to.y - before.y) / 8,
      to.x - (after.x - from.x) / 8,
      to.y - (after.y - from.y) / 8,
      to.x,
      to.y,
    );
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = pad * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A tapered segment with rounded ends. */
function capsule(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, ra: number, rb: number): void {
  const n = unit(-(b.y - a.y), b.x - a.x);
  ctx.beginPath();
  ctx.moveTo(a.x + n.x * ra, a.y + n.y * ra);
  ctx.lineTo(b.x + n.x * rb, b.y + n.y * rb);
  ctx.lineTo(b.x - n.x * rb, b.y - n.y * rb);
  ctx.lineTo(a.x - n.x * ra, a.y - n.y * ra);
  ctx.closePath();
  ctx.fill();
  for (const [p, radius] of [[a, ra], [b, rb]] as const) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function unit(x: number, y: number): Vec {
  const length = Math.hypot(x, y);
  return length > 1e-6 ? { x: x / length, y: y / length } : { x: 0, y: 1 };
}
