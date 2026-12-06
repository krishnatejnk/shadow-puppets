# Shadow Puppets

Your hand on the webcam becomes a shadow puppet on a candle-lit paper screen.

**Try it: https://shadow-puppets-peach.vercel.app**

See [PLAN.md](PLAN.md) for how it was designed.

## Run

```
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera.

- `npm test` runs the unit tests.
- `npm run build` type-checks and builds into `dist/`; `npm run preview` then serves it with the same security headers as production.

## Playing

The hint at the bottom teaches the shapes you have not found yet. `snapshot` saves a PNG and `record` saves a clip of up to 8 seconds (MP4 where the browser can, otherwise WebM). Both show the screen only: no buttons, and never the camera.

`sound off` turns on a soft candle crackle, made in the browser. It is off each time you open the page, and clips have no sound.

On phones the screen is kept awake while you play. A phone only allows the camera over https, so test on one after deploying.

Found animals are remembered in your browser. Add `?reset` to the address to start over.

## Debug view

| Key | Does |
|---|---|
| `D` | Show or hide the debug view |
| `1`–`5` | Choose the pose to record: rabbit, dog, snail, swan, relaxed |
| `C` | Record that pose (3 s countdown, then 2 s) |

The number keys and `C` work only while the debug view is showing. Without a keyboard, add `?debug` to the address.

The first lines give the screen, tracking and camera frame rates, the time one detection takes, how bright the picture is, which graphics chip the browser uses, and which part is the slow one.

Recordings hold the 21 hand points only, never pictures. With `npm run dev` they are saved to `tests/fixtures/`.

Add `?cpu` to the address if tracking fails on the GPU.

**Slow, and the debug view says `Microsoft Basic Render Driver` or `SwiftShader`?** The browser is not using your graphics chip. Turn on graphics acceleration in the browser's settings (in Chrome and Edge it is under System), then restart the browser. The app copes by tracking on the processor and drawing less sharply, but it stays much slower than with a graphics chip.

With `npm run dev`, `?replay=dog` plays a recording instead of opening the camera (`?replay=dog:1` for the second one).

`/gallery.html` (dev only) shows each puppet on your recordings, with sliders for the morph and distance.

## Privacy

The camera picture is never drawn or uploaded. The model and WASM are served by the site itself, and the Content-Security-Policy in `vercel.json` blocks connections to other origins.

`@mediapipe/tasks-vision` is pinned to 0.10.35 on purpose: 1.x releases [send usage logs to Google](https://github.com/google-ai-edge/mediapipe/issues/6407). Check that before upgrading.

## Credits

Hand tracking is Google's [MediaPipe](https://github.com/google-ai-edge/mediapipe) (`@mediapipe/tasks-vision`, Apache-2.0) with its Hand Landmarker model in `public/models/`. The artwork, textures and sound are made by this code.
