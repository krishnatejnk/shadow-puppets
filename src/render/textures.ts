import type { Layout } from './layout';

/** Seeded, so the paper keeps the same creases from one visit to the next. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(
  width: number,
  height: number,
  options?: CanvasRenderingContext2DSettings,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return [element, element.getContext('2d', options)!];
}

/**
 * How much light the paper lets through at each spot (near white = thin):
 * blotches, creases, fibres and grain.
 */
export function paperTexture(width: number, height: number): HTMLCanvasElement {
  // Kept on the CPU: the grain pass below reads every pixel back.
  const [element, ctx] = canvas(width, height, { willReadFrequently: true });
  const next = random(1887);
  const unit = Math.min(width, height) / 800;
  ctx.fillStyle = 'rgb(226, 226, 226)';
  ctx.fillRect(0, 0, width, height);

  // Uneven thickness: broad clouds, then a finer mottle of pulp.
  for (const [count, smallest, spread, strength] of [[70, 80, 220, 0.12], [650, 7, 30, 0.1]]) {
    for (let i = 0; i < count; i++) {
      const x = next() * width;
      const y = next() * height;
      const radius = (smallest + next() * spread) * unit;
      const tone = next() < 0.5 ? '255, 255, 255' : '135, 135, 135';
      const blot = ctx.createRadialGradient(x, y, 0, x, y, radius);
      blot.addColorStop(0, `rgba(${tone}, ${strength * (0.4 + next() * 0.6)})`);
      blot.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = blot;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }

  // Wrinkles: a wide soft ridge, lit on one side and shaded on the other.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 22; i++) {
    const long = i < 5;
    let x = next() * width;
    let y = next() * height;
    let heading = next() * Math.PI * 2;
    const path: [number, number][] = [[x, y]];
    const steps = long ? 14 + Math.floor(next() * 10) : 3 + Math.floor(next() * 5);
    for (let s = 0; s < steps; s++) {
      heading += (next() - 0.5) * (long ? 0.22 : 0.8);
      x += Math.cos(heading) * 42 * unit;
      y += Math.sin(heading) * 42 * unit;
      path.push([x, y]);
    }
    const nx = -Math.sin(heading);
    const ny = Math.cos(heading);
    const [fromX, fromY] = path[0];
    const [toX, toY] = path[path.length - 1];
    for (const [side, tone] of [[-1, '255, 255, 255'], [1, '105, 105, 105']] as const) {
      // Layered strokes fake a soft edge without a canvas blur filter.
      for (const [spread, alpha] of [[22, 0.018], [12, 0.028], [5, 0.045], [1.5, 0.07]]) {
        // Creases rise out of the flat paper and sink back into it.
        const fade = ctx.createLinearGradient(fromX, fromY, toX, toY);
        for (const [stop, share] of [[0, 0], [0.3, 1], [0.65, 0.85], [1, 0]]) {
          fade.addColorStop(stop, `rgba(${tone}, ${alpha * share * (long ? 1.5 : 1.15)})`);
        }
        ctx.strokeStyle = fade;
        ctx.lineWidth = Math.max(1, spread * unit);
        ctx.beginPath();
        const shifted = path.map(([px, py]) => [
          px + nx * side * spread * 0.45 * unit,
          py + ny * side * spread * 0.45 * unit,
        ]);
        ctx.moveTo(shifted[0][0], shifted[0][1]);
        // Curve through the midpoints, so there are no corners.
        for (let j = 1; j < shifted.length - 1; j++) {
          const [cx, cy] = shifted[j];
          ctx.quadraticCurveTo(cx, cy, (cx + shifted[j + 1][0]) / 2, (cy + shifted[j + 1][1]) / 2);
        }
        ctx.lineTo(shifted[shifted.length - 1][0], shifted[shifted.length - 1][1]);
        ctx.stroke();
      }
    }
  }

  // Fibres: many short ones, and a few long strands you can pick out.
  const fibres = Math.round((width * height) / 420);
  for (let i = 0; i < fibres; i++) {
    const long = next() < 0.008;
    const x = next() * width;
    const y = next() * height;
    const angle = next() * Math.PI * 2;
    const length = (long ? 30 + next() * 40 : 3 + next() * 12) * unit;
    ctx.strokeStyle =
      next() < 0.6 ? `rgba(95, 95, 95, ${0.08 + next() * 0.28})` : `rgba(255, 255, 255, ${0.1 + next() * 0.35})`;
    ctx.lineWidth = Math.max(0.6, (0.4 + next()) * 1.2 * unit);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5 + (next() - 0.5) * length * 0.5,
      y + Math.sin(angle) * length * 0.5 + (next() - 0.5) * length * 0.5,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length,
    );
    ctx.stroke();
  }

  // Grain.
  const image = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (next() - 0.5) * 14;
    image.data[i] += grain;
    image.data[i + 1] += grain;
    image.data[i + 2] += grain;
  }
  ctx.putImageData(image, 0, 0);
  return element;
}

/** The wooden frame, transparent where the paper shows. */
export function frameTexture(layout: Layout, ratio: number): HTMLCanvasElement {
  const width = Math.round(layout.width * ratio);
  const height = Math.round(layout.height * ratio);
  const [element, ctx] = canvas(width, height);
  const next = random(42);
  const left = layout.paper.x * ratio;
  const top = layout.paper.y * ratio;
  const right = left + layout.paper.width * ratio;
  const bottom = top + layout.paper.height * ratio;
  const wood = layout.frame * ratio;

  // The wall behind the frame.
  ctx.fillStyle = '#0d0704';
  ctx.fillRect(0, 0, width, height);

  // Four mitred rails, each with grain running along its length.
  const outer = [left - wood, top - wood, right + wood, bottom + wood];
  const rails: { points: number[][]; horizontal: boolean; tone: string }[] = [
    { points: [[outer[0], outer[1]], [outer[2], outer[1]], [right, top], [left, top]], horizontal: true, tone: '#3a2111' },
    { points: [[left, bottom], [right, bottom], [outer[2], outer[3]], [outer[0], outer[3]]], horizontal: true, tone: '#4a2b16' },
    { points: [[outer[0], outer[1]], [left, top], [left, bottom], [outer[0], outer[3]]], horizontal: false, tone: '#40250f' },
    { points: [[right, top], [outer[2], outer[1]], [outer[2], outer[3]], [right, bottom]], horizontal: false, tone: '#432712' },
  ];
  for (const rail of rails) {
    ctx.save();
    ctx.beginPath();
    rail.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = rail.tone;
    ctx.fill();
    const xs = rail.points.map((p) => p[0]);
    const ys = rail.points.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let i = 0; i < 38; i++) {
      ctx.strokeStyle = next() < 0.6 ? `rgba(15, 7, 2, ${0.15 + next() * 0.35})` : `rgba(160, 100, 52, ${0.06 + next() * 0.18})`;
      ctx.lineWidth = 0.5 + next() * 1.8 * ratio;
      const across = next();
      const phase = next() * 6.28;
      const wave = next() * 2.5 * ratio;
      ctx.beginPath();
      for (let s = 0; s <= 60; s++) {
        const along = s / 60;
        const wobble = Math.sin(along * 14 + phase) * wave;
        const x = rail.horizontal ? minX + along * (maxX - minX) : minX + across * (maxX - minX) + wobble;
        const y = rail.horizontal ? minY + across * (maxY - minY) + wobble : minY + along * (maxY - minY);
        if (s) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bevels: a dark inner lip with a thin lit edge outside it.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.lineWidth = wood * 0.16;
  ctx.strokeRect(left - wood * 0.08, top - wood * 0.08, right - left + wood * 0.16, bottom - top + wood * 0.16);
  ctx.strokeStyle = 'rgba(214, 146, 78, 0.4)';
  ctx.lineWidth = Math.max(1, ratio);
  ctx.strokeRect(left - wood * 0.18, top - wood * 0.18, right - left + wood * 0.36, bottom - top + wood * 0.36);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.strokeRect(outer[0], outer[1], outer[2] - outer[0], outer[3] - outer[1]);

  // Mitre joints where the rails meet.
  for (const [fromX, fromY, toX, toY] of [
    [outer[0], outer[1], left, top],
    [outer[2], outer[1], right, top],
    [outer[2], outer[3], right, bottom],
    [outer[0], outer[3], left, bottom],
  ]) {
    for (const [offset, style] of [[0, 'rgba(0, 0, 0, 0.7)'], [1, 'rgba(214, 146, 78, 0.22)']] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = Math.max(1, ratio);
      ctx.beginPath();
      ctx.moveTo(fromX + offset * ratio, fromY);
      ctx.lineTo(toX + offset * ratio, toY);
      ctx.stroke();
    }
  }

  // Light spilling off the paper onto the edge of the wood.
  ctx.strokeStyle = 'rgba(255, 168, 78, 0.22)';
  ctx.lineWidth = Math.max(1, wood * 0.06);
  ctx.strokeRect(left - wood * 0.03, top - wood * 0.03, right - left + wood * 0.06, bottom - top + wood * 0.06);

  ctx.clearRect(left, top, right - left, bottom - top);
  return element;
}
