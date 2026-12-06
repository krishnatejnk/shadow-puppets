import { apparentScale, drawHandShadow } from '../puppets/handShadow';
import type { HandFrame } from '../tracking/handFrame';
import { candleAt } from './candle';
import { softnessFor } from './depth';
import { computeLayout, toScreen, type Layout } from './layout';
import { Presence } from './presence';
import { ScreenRenderer } from './renderer';

/** The shadow is soft, so its mask never needs to be large. */
const MASK_MAX_HEIGHT = 540;
const MAX_PIXEL_RATIO = 1.5;
/** Repainting the paper is slow, so wait for a window resize to finish. */
const RESIZE_SETTLE_MS = 200;

/** Turns the current hand into a picture of the lit screen. */
export class Scene {
  layout!: Layout;
  private renderer: ScreenRenderer;
  private readonly mask = document.createElement('canvas');
  private readonly ctx = this.mask.getContext('2d')!;
  private readonly presence = new Presence();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private softness = 0.008;
  private sized = '';
  private wanted = { key: '', since: 0 };
  private drawn: HandFrame | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new ScreenRenderer(canvas);
    // Graphics drivers occasionally reset; rebuild when the context returns.
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.renderer = new ScreenRenderer(canvas);
      this.sized = '';
    });
  }

  render(hand: HandFrame | null, aspect: number, now: number): void {
    const changed = this.fit(aspect, now);
    const { hand: shown, alpha } = this.presence.update(hand, now);
    const redraw = changed || shown !== this.drawn;
    if (redraw) this.drawMask(shown);

    if (shown) {
      // Ease toward the new softness so depth changes do not pop.
      this.softness += (softnessFor(apparentScale(shown)) - this.softness) * 0.15;
    }
    this.renderer.render({
      mask: this.mask,
      maskChanged: redraw,
      softness: this.softness,
      presence: alpha,
      candle: candleAt(now / 1000, this.calm.matches ? 0.25 : 1),
    });
  }

  private fit(aspect: number, now: number): boolean {
    const { innerWidth: width, innerHeight: height } = window;
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    const key = `${width}x${height}@${ratio}:${aspect.toFixed(3)}`;
    if (key === this.sized) return false;
    if (key !== this.wanted.key) this.wanted = { key, since: now };
    // The first layout is immediate; later ones wait for the size to settle.
    if (this.sized && now - this.wanted.since < RESIZE_SETTLE_MS) return false;
    this.sized = key;

    this.layout = computeLayout(width, height, aspect);
    this.renderer.resize(this.layout, ratio);
    const { paper } = this.layout;
    const maskHeight = Math.max(1, Math.min(MASK_MAX_HEIGHT, Math.round(paper.height)));
    this.mask.height = maskHeight;
    this.mask.width = Math.max(1, Math.round((paper.width / paper.height) * maskHeight));
    return true;
  }

  private drawMask(hand: HandFrame | null): void {
    this.drawn = hand;
    const { ctx, mask, layout } = this;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, mask.width, mask.height);
    if (!hand) return;

    const k = mask.height / layout.paper.height;
    const points = hand.points.map((p) => {
      const s = toScreen(layout, p);
      return { x: (s.x - layout.paper.x) * k, y: (s.y - layout.paper.y) * k };
    });
    ctx.fillStyle = '#fff';
    drawHandShadow(ctx, points, apparentScale(hand) * layout.scale * k, mask.height);
  }
}
