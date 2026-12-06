import { PUPPETS } from '../puppets';
import { apparentScale, drawHandShadow } from '../puppets/handShadow';
import { Morph } from '../puppets/morph';
import { jawOpening } from '../shapes/dog';
import { distance, features, ramp } from '../shapes/features';
import type { Recognition } from '../shapes/recognizer';
import type { ShapeId } from '../shapes/registry';
import { softwareGraphics } from '../tracking/graphics';
import type { HandFrame } from '../tracking/handFrame';
import { candleAt } from './candle';
import { softnessFor, softnessScale } from './depth';
import { computeLayout, toScreen, type Layout } from './layout';
import { Presence } from './presence';
import { ScreenRenderer } from './renderer';

/** The shadow is soft, so its mask never needs to be large. */
const MASK_MAX_HEIGHT = 540;
const MAX_PIXEL_RATIO = 1.5;
/** Without a graphics chip every pixel is drawn by the processor, which tracking needs. */
const SOFTWARE_PIXEL_RATIO = 1;
/** Repainting the paper is slow, so wait for a window resize to finish. */
const RESIZE_SETTLE_MS = 200;

/** Turns the current hand into a picture of the lit screen. */
export class Scene {
  layout!: Layout;
  private renderer: ScreenRenderer;
  private readonly mask = document.createElement('canvas');
  private readonly ctx = this.mask.getContext('2d')!;
  private readonly puppetMask = document.createElement('canvas');
  private readonly puppetCtx = this.puppetMask.getContext('2d')!;
  private readonly morph = new Morph<ShapeId>();
  /** The gallery sets this to hold a puppet at a chosen point of its morph. */
  pinned: { shape: ShapeId; progress: number } | null = null;
  private readonly presence = new Presence();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** While true the size is frozen; a video cannot change size midway. */
  locked = false;
  private softness = 0.008;
  private readonly maxRatio = softwareGraphics() ? SOFTWARE_PIXEL_RATIO : MAX_PIXEL_RATIO;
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

  render(hand: HandFrame | null, recognition: Recognition, aspect: number, now: number): void {
    const changed = this.fit(aspect, now);
    const { hand: shown, alpha } = this.presence.update(hand, now);
    const redraw = changed || shown !== this.drawn;
    if (redraw) this.drawMask(shown);

    this.morph.update(shown ? recognition.shape : null, now);
    const { shape, progress } = this.pinned ?? this.morph;
    const animal = shown !== null && shape !== null && progress > 0;
    // The animal moves on its own (blinks, twitches), so redraw it every frame.
    if (animal) this.drawPuppet(shown, shape, recognition.facing, progress, now);
    const midway = animal ? Math.sin(progress * Math.PI) : 0;
    const candle = candleAt(now / 1000, this.calm.matches ? 0.25 : 1);

    if (shown) {
      // Ease toward the new softness so depth changes do not pop.
      this.softness += (softnessFor(apparentScale(shown)) - this.softness) * 0.15;
    }
    this.renderer.render({
      mask: this.mask,
      maskChanged: redraw,
      puppet: animal ? this.puppetMask : null,
      blend: ramp(progress, 0, 1),
      firm: midway,
      // Mid-morph the shadow softens, as if drifting toward the flame, and the flame dips.
      softness: (this.softness + 0.018 * midway) * softnessScale(this.layout.scale, this.layout.paper.height),
      presence: alpha,
      candle: { ...candle, intensity: candle.intensity * (1 - 0.07 * midway) },
    });
  }

  private fit(aspect: number, now: number): boolean {
    const { innerWidth: width, innerHeight: height } = window;
    const ratio = Math.min(this.maxRatio, window.devicePixelRatio || 1);
    const key = `${width}x${height}@${ratio}:${aspect.toFixed(3)}`;
    if (key === this.sized || (this.locked && this.sized)) return false;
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
    this.puppetMask.width = this.mask.width;
    this.puppetMask.height = this.mask.height;
    return true;
  }

  private drawMask(hand: HandFrame | null): void {
    this.drawn = hand;
    const { ctx, mask } = this;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, mask.width, mask.height);
    if (!hand) return;

    const { points, pxPerMetre } = this.place(hand);
    ctx.fillStyle = '#fff';
    drawHandShadow(ctx, points, pxPerMetre, mask.height);
  }

  private drawPuppet(hand: HandFrame, shape: ShapeId, facing: 1 | -1, progress: number, now: number): void {
    const { puppetCtx: ctx, puppetMask: mask } = this;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, mask.width, mask.height);
    const { points, pxPerMetre } = this.place(hand);
    ctx.fillStyle = '#fff';
    PUPPETS[shape](ctx, {
      points,
      pxPerMetre,
      features: features(hand),
      jaw: jawOpening(hand),
      unit: pxPerMetre * distance(hand.world[0], hand.world[9]),
      bottom: mask.height,
      facing,
      // The eye and mouth appear only once the outline has nearly formed.
      detail: ramp(progress, 0.65, 1),
      seconds: now / 1000,
    });
  }

  /** The hand in mask pixels. */
  private place(hand: HandFrame) {
    const { layout, mask } = this;
    const k = mask.height / layout.paper.height;
    const points = hand.points.map((p) => {
      const s = toScreen(layout, p);
      return { x: (s.x - layout.paper.x) * k, y: (s.y - layout.paper.y) * k };
    });
    return { points, pxPerMetre: apparentScale(hand) * layout.scale * k };
  }
}
