/** Where the frame, paper and camera image sit inside the window (CSS pixels). */
export interface Layout {
  width: number;
  height: number;
  /** Thickness of the wooden frame. */
  frame: number;
  paper: { x: number; y: number; width: number; height: number };
  /** Screen pixels per camera image height. */
  scale: number;
  /** Where the camera image's top-left corner lands. */
  origin: { x: number; y: number };
}

export function computeLayout(width: number, height: number, aspect: number): Layout {
  const short = Math.min(width, height);
  const margin = Math.round(short * 0.012);
  const frame = Math.round(Math.min(40, Math.max(10, short * 0.034)));
  const inset = margin + frame;
  const paper = {
    x: inset,
    y: inset,
    width: Math.max(1, width - inset * 2),
    height: Math.max(1, height - inset * 2),
  };
  // Halfway (geometrically) between showing the whole camera image and filling
  // the paper: the edges stay reachable without leaving wide dead margins.
  const contain = Math.min(paper.width / aspect, paper.height);
  const cover = Math.max(paper.width / aspect, paper.height);
  const scale = Math.sqrt(contain * cover);
  return {
    width,
    height,
    frame,
    paper,
    scale,
    origin: {
      x: paper.x + paper.width / 2 - (aspect * scale) / 2,
      y: paper.y + paper.height / 2 - scale / 2,
    },
  };
}

export function toScreen(layout: Layout, p: { x: number; y: number }): { x: number; y: number } {
  return { x: layout.origin.x + p.x * layout.scale, y: layout.origin.y + p.y * layout.scale };
}
