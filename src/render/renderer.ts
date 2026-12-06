import type { Candle } from './candle';
import type { Layout } from './layout';
import { BLUR, SCREEN, VERTEX } from './shaders';
import { frameTexture, paperTexture } from './textures';

const PAPER_MAX_WIDTH = 1280;

interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
}

export interface RenderInput {
  /** White shape on black, covering the paper. */
  mask: HTMLCanvasElement;
  /** True when the mask has been redrawn since the last frame. */
  maskChanged: boolean;
  /** The animal's mask, the same size, or null when only the hand shows. */
  puppet: HTMLCanvasElement | null;
  /** 0 = all `mask`, 1 = all `puppet`. */
  blend: number;
  /** How strongly to pull the half-blended outline together, 0..1. */
  firm: number;
  /** Edge softness as a sigma in fractions of the paper height. */
  softness: number;
  presence: number;
  candle: Candle;
}

/** Composites paper, candlelight, blurred shadow and frame in WebGL2. */
export class ScreenRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly blur: WebGLProgram;
  private readonly screen: WebGLProgram;
  private readonly mask: WebGLTexture;
  private readonly puppet: WebGLTexture;
  private readonly paper: WebGLTexture;
  private readonly frame: WebGLTexture;
  private targets: Target[] = [];
  private targetSize = { width: 0, height: 0 };
  private maskSize = '';
  private paperSize = '';
  private layout: Layout | null = null;
  private ratio = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) throw new Error('This browser does not support WebGL2.');
    this.gl = gl;
    this.blur = link(gl, VERTEX, BLUR);
    this.screen = link(gl, VERTEX, SCREEN);
    this.mask = texture(gl);
    this.puppet = texture(gl);
    this.paper = texture(gl);
    this.frame = texture(gl);
  }

  /** Rebuilds the paper and frame; call when the window or layout changes. */
  resize(layout: Layout, ratio: number): void {
    const { gl } = this;
    this.layout = layout;
    this.ratio = ratio;
    // Even sizes: some video encoders refuse odd ones.
    this.canvas.width = Math.round((layout.width * ratio) / 2) * 2;
    this.canvas.height = Math.round((layout.height * ratio) / 2) * 2;
    // Painted below full resolution on big screens: it keeps start-up quick.
    const shrink = Math.min(1, PAPER_MAX_WIDTH / layout.paper.width);
    const width = Math.round(layout.paper.width * shrink);
    const height = Math.round(layout.paper.height * shrink);
    if (`${width}x${height}` !== this.paperSize) {
      this.paperSize = `${width}x${height}`;
      upload(gl, this.paper, paperTexture(width, height));
    }
    upload(gl, this.frame, frameTexture(layout, ratio));
  }

  render({ mask, maskChanged, puppet, blend, firm, softness, presence, candle }: RenderInput): void {
    const { gl, layout, ratio } = this;
    if (!layout) return;

    const size = `${mask.width}x${mask.height}`;
    const resized = size !== this.maskSize;
    if (resized) {
      this.maskSize = size;
      this.createTargets(Math.max(1, mask.width >> 1), Math.max(1, mask.height >> 1));
    }
    if (maskChanged || resized) upload(gl, this.mask, mask);
    if (puppet) upload(gl, this.puppet, puppet);

    // Blur at half resolution, across then down.
    const { width, height } = this.targetSize;
    gl.useProgram(this.blur);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(gl.getUniformLocation(this.blur, 'size'), width, height);
    gl.uniform1f(gl.getUniformLocation(this.blur, 'sigma'), Math.max(0.5, softness * height));
    gl.uniform1i(gl.getUniformLocation(this.blur, 'source'), 0);
    gl.uniform1i(gl.getUniformLocation(this.blur, 'other'), 1);
    // The first pass blends hand and animal; the second only blurs.
    const passes = [
      { from: this.mask, other: puppet ? this.puppet : this.mask, mix: puppet ? blend : 0, to: this.targets[0], direction: [1, 0] },
      { from: this.targets[0].texture, other: this.targets[0].texture, mix: 0, to: this.targets[1], direction: [0, 1] },
    ];
    for (const { from, other, mix, to, direction } of passes) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, other);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform1f(gl.getUniformLocation(this.blur, 'blend'), mix);
      gl.uniform2f(gl.getUniformLocation(this.blur, 'direction'), direction[0], direction[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.screen);
    const at = (name: string) => gl.getUniformLocation(this.screen, name);
    [this.paper, this.frame, this.targets[1].texture].forEach((bound, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, bound);
    });
    gl.uniform1i(at('paper'), 0);
    gl.uniform1i(at('frame'), 1);
    gl.uniform1i(at('shadow'), 2);
    gl.uniform2f(at('resolution'), this.canvas.width, this.canvas.height);
    const { paper } = layout;
    gl.uniform4f(at('sheet'), paper.x * ratio, paper.y * ratio, paper.width * ratio, paper.height * ratio);
    gl.uniform2f(at('flame'), candle.dx, candle.dy);
    gl.uniform1f(at('intensity'), candle.intensity);
    gl.uniform1f(at('presence'), presence);
    gl.uniform1f(at('firm'), firm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private createTargets(width: number, height: number): void {
    const { gl } = this;
    for (const target of this.targets) {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    this.targetSize = { width, height };
    this.targets = [0, 1].map(() => {
      const colour = texture(gl);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
      return { texture: colour, framebuffer };
    });
  }
}

function texture(gl: WebGL2RenderingContext): WebGLTexture {
  const created = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, created);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return created;
}

function upload(gl: WebGL2RenderingContext, into: WebGLTexture, source: HTMLCanvasElement): void {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, into);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`Shader failed to link: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}
