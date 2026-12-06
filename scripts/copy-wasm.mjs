// Serves MediaPipe's WASM from our own origin, so nothing loads from a CDN.
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../node_modules/@mediapipe/tasks-vision/wasm', import.meta.url));
const to = fileURLToPath(new URL('../public/wasm', import.meta.url));

cpSync(from, to, { recursive: true });
