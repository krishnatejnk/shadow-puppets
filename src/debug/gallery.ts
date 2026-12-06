/** Dev only (/gallery.html): look at each puppet on recorded hands and tune it. */
import { Scene } from '../render/scene';
import { SHAPES, type ShapeId } from '../shapes/registry';
import { toHandFrame, type HandFrame, type RawHand } from '../tracking/handFrame';
import { listRecordings, loadReplay, type Replay } from './replay';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const puppet = $<HTMLSelectElement>('#puppet');
const recording = $<HTMLSelectElement>('#recording');
const morph = $<HTMLInputElement>('#morph');
const closeness = $<HTMLInputElement>('#closeness');
const mirror = $<HTMLInputElement>('#mirror');
const play = $<HTMLInputElement>('#play');

const scene = new Scene($<HTMLCanvasElement>('#stage'));
const query = new URLSearchParams(location.search);

for (const shape of SHAPES) puppet.add(new Option(shape.id));
for (const name of listRecordings()) recording.add(new Option(name));
puppet.value = query.get('puppet') ?? SHAPES[0].id;
recording.value = query.get('hand') ?? `${puppet.value}:0`;
morph.value = query.get('morph') ?? '1';
closeness.value = query.get('closeness') ?? '1';
mirror.checked = query.has('mirror');

let replay: Replay | null = null;
const load = async () => (replay = await loadReplay(recording.value));
recording.addEventListener('change', load);
puppet.addEventListener('change', () => {
  recording.value = `${puppet.value}:0`;
  void load();
});
await load();

/** Scales the hand about the middle of the picture, as if moved toward the camera. */
function nearer(hand: HandFrame, aspect: number, k: number): HandFrame {
  const middle = { x: aspect / 2, y: 0.5 };
  return {
    ...hand,
    points: hand.points.map((p) => ({ x: middle.x + (p.x - middle.x) * k, y: middle.y + (p.y - middle.y) * k, z: p.z * k })),
  };
}

/** The same pose made with the other hand. */
function mirrored(raw: RawHand): RawHand {
  return {
    ...raw,
    landmarks: raw.landmarks.map((p) => ({ ...p, x: 1 - p.x })),
    worldLandmarks: raw.worldLandmarks.map((p) => ({ ...p, x: -p.x })),
  };
}

let frozenAt = 0;
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  if (!replay) return;
  if (play.checked) frozenAt = now;

  const raw = replay.at(frozenAt);
  const posed = toHandFrame(mirror.checked ? mirrored(raw) : raw, replay.aspect);
  const hand = nearer(posed, replay.aspect, Number(closeness.value));
  const shape = puppet.value as ShapeId;
  const facing = SHAPES.find((s) => s.id === shape)!.facing(hand) >= 0 ? 1 : -1;
  scene.pinned = { shape, progress: Number(morph.value) };
  scene.render(hand, { shape, facing }, replay.aspect, now);
}
frame();
