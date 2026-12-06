/**
 * A candle's sound, made on the spot with Web Audio (no sound files): a faint
 * breathing hiss of flame with small irregular snaps.
 */

export interface Snap {
  /** Seconds on the audio clock. */
  at: number;
  length: number;
  frequency: number;
  volume: number;
}

/** Average seconds between snaps. */
const GAP = 0.32;

/** The snaps falling between `from` and `to`, and when the one after them is due. */
export function snapsBetween(from: number, to: number, random: () => number): { snaps: Snap[]; next: number } {
  const snaps: Snap[] = [];
  let at = from;
  while (at < to) {
    // Mostly tiny ticks; now and then a lower, louder pop.
    const pop = random() < 0.06;
    snaps.push({
      at,
      length: pop ? 0.03 + random() * 0.03 : 0.003 + random() * 0.012,
      frequency: pop ? 500 + random() * 700 : 1800 + random() * 4200,
      volume: pop ? 0.2 + random() * 0.12 : 0.02 + random() ** 2 * 0.16,
    });
    // Bunched like real crackling, not evenly spaced.
    at += -Math.log(1 - random()) * GAP;
  }
  return { snaps, next: at };
}

/** One second of white noise, the raw material for both sounds. */
function noise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Overall loudness: soft, but audible on laptop speakers. */
const LEVEL = 3;

export class CandleSound {
  private readonly noise: AudioBuffer;
  private readonly output: GainNode;
  private due = 0;

  constructor(private readonly context: BaseAudioContext) {
    this.noise = noise(context);
    this.output = context.createGain();
    this.output.gain.value = LEVEL;
    this.output.connect(context.destination);
    this.startFlame();
  }

  /** Books the snaps up to `until`; call again before that time arrives. */
  schedule(until: number): void {
    const from = Math.max(this.due, this.context.currentTime);
    if (from >= until) return;
    const { snaps, next } = snapsBetween(from, until, Math.random);
    snaps.forEach((snap) => this.play(snap));
    this.due = next;
  }

  private startFlame(): void {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 320;
    const gain = context.createGain();
    gain.gain.value = 0.05;
    // A slow swell so the hiss never sits perfectly still.
    const breath = context.createOscillator();
    breath.frequency.value = 0.23;
    const depth = context.createGain();
    depth.gain.value = 0.015;
    breath.connect(depth).connect(gain.gain);
    source.connect(low).connect(gain).connect(this.output);
    source.start();
    breath.start();
  }

  private play({ at, length, frequency, volume }: Snap): void {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = frequency;
    band.Q.value = 1.5;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(band).connect(gain).connect(this.output);
    source.start(at, Math.random() * 0.9, length);
  }
}

/** The on/off switch. Nothing is created until the first time it is turned on. */
export class Crackle {
  private context: AudioContext | null = null;
  private sound: CandleSound | null = null;
  private timer = 0;
  on = false;

  async toggle(): Promise<boolean> {
    this.on = !this.on;
    clearInterval(this.timer);
    if (!this.on) {
      await this.context?.suspend();
      return this.on;
    }
    // Must be created from a click, or the browser keeps it silent.
    const context = (this.context ??= new AudioContext());
    const sound = (this.sound ??= new CandleSound(context));
    await context.resume();
    const book = () => sound.schedule(context.currentTime + 0.5);
    book();
    this.timer = window.setInterval(book, 150);
    return this.on;
  }
}
