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
  /** Camera width / height. */
  aspect: number;
  raw: HandFrame | null;
  smoothed: HandFrame | null;
  lines: string[];
}

/** Draws landmark points and numbers. The camera picture is never drawn. */
export function drawOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, state: OverlayState): void {
  // Fit the camera's frame inside the window so you can see where its edges are.
  const scale = Math.min(width / state.aspect, height);
  const left = (width - state.aspect * scale) / 2;
  const top = (height - scale) / 2;
  const at = (p: Point): [number, number] => [left + p.x * scale, top + p.y * scale];

  ctx.strokeStyle = 'rgba(243, 217, 168, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, state.aspect * scale, scale);

  // Unsmoothed points, faint, to compare jitter and lag.
  if (state.raw) {
    ctx.fillStyle = 'rgba(120, 190, 255, 0.6)';
    for (const p of state.raw.points) dot(ctx, at(p), 3);
  }

  if (state.smoothed) {
    const { points } = state.smoothed;
    ctx.strokeStyle = '#f3b35a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of BONES) {
      ctx.moveTo(...at(points[a]));
      ctx.lineTo(...at(points[b]));
    }
    ctx.stroke();
    ctx.fillStyle = '#fff2d6';
    ctx.font = '12px monospace';
    points.forEach((p, i) => {
      dot(ctx, at(p), 4);
      const [x, y] = at(p);
      ctx.fillText(String(i), x + 6, y - 6);
    });
  }

  ctx.fillStyle = '#f3d9a8';
  ctx.font = '13px monospace';
  state.lines.forEach((line, i) => ctx.fillText(line, 14, 22 + i * 18));
}

function dot(ctx: CanvasRenderingContext2D, [x, y]: [number, number], radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
