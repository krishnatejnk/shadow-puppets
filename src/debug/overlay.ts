import { toScreen, type Layout } from '../render/layout';
import type { HandFrame, Point } from '../tracking/handFrame';

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export interface OverlayState {
  layout: Layout;
  /** Camera width / height. */
  aspect: number;
  raw: HandFrame | null;
  smoothed: HandFrame | null;
  lines: string[];
}

/** Draws landmark points and numbers over the shadow. The camera picture is never drawn. */
export function drawOverlay(ctx: CanvasRenderingContext2D, state: OverlayState): void {
  const at = (p: Point): [number, number] => {
    const s = toScreen(state.layout, p);
    return [s.x, s.y];
  };

  // Where the camera's view ends.
  const [left, top] = at({ x: 0, y: 0, z: 0 });
  const [right, bottom] = at({ x: state.aspect, y: 1, z: 0 });
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.setLineDash([]);

  // Unsmoothed points, in blue, to compare jitter and lag.
  if (state.raw) {
    ctx.fillStyle = 'rgba(120, 190, 255, 0.8)';
    for (const p of state.raw.points) dot(ctx, at(p), 3);
  }

  if (state.smoothed) {
    const { points } = state.smoothed;
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of BONES) {
      ctx.moveTo(...at(points[a]));
      ctx.lineTo(...at(points[b]));
    }
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '12px monospace';
    points.forEach((p, i) => {
      dot(ctx, at(p), 4);
      const [x, y] = at(p);
      ctx.fillText(String(i), x + 6, y - 6);
    });
  }

  const x = state.layout.paper.x + 10;
  const y = state.layout.paper.y + 10;
  ctx.font = '13px monospace';
  const width = Math.max(...state.lines.map((line) => ctx.measureText(line).width));
  ctx.fillStyle = 'rgba(20, 10, 5, 0.78)';
  ctx.fillRect(x, y, width + 16, state.lines.length * 18 + 10);
  ctx.fillStyle = '#f3d9a8';
  state.lines.forEach((line, i) => ctx.fillText(line, x + 8, y + 18 + i * 18));
}

function dot(ctx: CanvasRenderingContext2D, [x, y]: [number, number], radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
