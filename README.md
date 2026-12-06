# Shadow Puppets

Your hand on the webcam becomes a shadow puppet on a candle-lit paper screen. See [PLAN.md](PLAN.md).

## Run

```
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera.

- `npm test` runs the unit tests.
- `npm run build` type-checks and builds into `dist/`.

## Debug view

| Key | Does |
|---|---|
| `D` | Show or hide the debug view |
| `1`–`5` | Choose the pose to record: rabbit, dog, snail, swan, relaxed |
| `C` | Record that pose (3 s countdown, then 2 s) |

Recordings hold the 21 hand points only, never pictures. With `npm run dev` they are saved to `tests/fixtures/`.

Add `?cpu` to the address if tracking fails on the GPU.

## Privacy

The camera picture is never drawn or uploaded. The model and WASM are served by the site itself, and the Content-Security-Policy in `vercel.json` blocks connections to other origins.

`@mediapipe/tasks-vision` is pinned to 0.10.35 on purpose: 1.x releases [send usage logs to Google](https://github.com/google-ai-edge/mediapipe/issues/6407). Check that before upgrading.
