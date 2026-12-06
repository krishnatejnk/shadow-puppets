# Shadow Puppets: build plan

Status: approved. Steps 1 to 5 built and tried on the laptop, which runs at a good frame rate with graphics acceleration on. Step 6: sound, texture polish and phone layout are built; the code is on GitHub and the site is live at https://shadow-puppets-peach.vercel.app; a real-phone test is still to do.

## Findings that change the brief

1. **Recent MediaPipe versions send usage logs to Google.** [Developer reports](https://github.com/google-ai-edge/mediapipe/issues/6407) say `@mediapipe/tasks-vision` 1.0.0 onward posts usage stats to `odml.pa.googleapis.com`, with no off switch. The reports say no video or landmarks are sent, but it breaks the spirit of "everything stays on your device". Plan: pin **0.10.35** (reported to have no logger) and also block outside connections with a Content-Security-Policy. I'll check the network tab myself, and you should too.
2. **Rabbit and snail are nearly the same hand.** Both are index + middle out with the rest curled. The reliable difference is direction: rabbit ears point up, snail antennae point sideways.
3. **The hand model cannot see your arm.** It returns 21 points from wrist to fingertips. So the swan's "bent wrist" is judged by the hand's angle, assuming the arm comes up from below, and the neck is drawn by the app.

## 1. Folder structure and modules

TypeScript + Vite, no framework. Types are worth it here because the code is mostly indexing 21 points and passing scores around.

```
Shadow Puppets/
  index.html
  gallery.html            dev only: every puppet with sliders, for tuning art
  vercel.json             security headers (CSP, camera permission)
  public/
    models/hand_landmarker.task
    wasm/                 copied from node_modules at build time
  src/
    main.ts               startup and the frame loop
    camera/webcam.ts      permission, stream, hidden <video>
    tracking/
      landmarker.ts       MediaPipe wrapper (GPU, falls back to CPU)
      filter.ts           One Euro smoothing
      handFrame.ts        mirrored, aspect-corrected hand data
    shapes/
      features.ts         finger extension, angles, pinch distances
      rabbit.ts dog.ts snail.ts swan.ts
      registry.ts         list of shapes; two-hand shapes slot in later
      stateMachine.ts     hysteresis and timing
    puppets/
      handShadow.ts       plain hand from landmarks
      rig.ts              parts, pivots, mirroring
      rabbit.ts dog.ts snail.ts swan.ts
    render/
      renderer.ts mask.ts candle.ts paper.ts
      shaders/
    ui/                   hints, counter, card, buttons, permission screen
    export/save.ts clip.ts
    audio/crackle.ts
    debug/overlay.ts fixtures.ts
  tests/
    shapes.test.ts
    fixtures/*.json       recorded landmarks from your hand
```

Data flows one way: camera → landmarks → smoothing → shape scores → state machine → puppet drawn into a mask → shader lights it on the paper.

## 2. Shadow rendering

**Recommendation: (a), draw the hand from the landmarks.**

| | (a) Landmarks | (b) Segmentation |
|---|---|---|
| Looks like your real hand | Approximate | Closer, if the mask is clean |
| Model available | Already needed for recognition | [MediaPipe's segmenters](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) cover people, hair and general objects; none is hand-only |
| Face or body behind hand | Not affected | Merges into the shadow |
| Performance | One model | Two models per frame |
| Morph into animal | Easy: same coordinates | Needs two systems aligned |
| Edge stability | Smooth after filtering | Tends to shimmer |

The cost of (a) is that it can look like a mitten or a string of sausages. To counter that:

- Tapered capsules per bone (thick at the knuckle, thinner at the tip), with radii per finger.
- A filled palm polygon through the wrist, thumb base and knuckles, plus webbing between thumb and index.
- A forearm drawn from the wrist off the bottom edge, so the hand never floats.
- Blur then soft threshold, which melts the joints together.

**Renderer:** draw shapes with Canvas 2D into an offscreen mask, then composite in **WebGL2**. The shader does blur, penumbra, paper, candle falloff, vignette and wooden frame. Pure Canvas 2D is simpler, but its blur filter is unreliable in Safari and slow at large radii.

**Candle:** light position and brightness follow layered smooth noise. The same value shifts the shadow offset, scale and blur slightly, so the flicker affects the shadow and not only the background. Shadow colour is a deep brown (about `#24140b`), never pure black, with a little amber bleeding into the soft edge.

**Depth:** size follows the hand's apparent size in the camera automatically. Blur grows with that size, clamped at both ends. Size is estimated from several bones so that tilting the hand doesn't read as moving away.

**Textures** are generated in code (paper fibres, wrinkles, wood), so there are no image assets or licences.

## 3. Shape detection

Notation: landmarks 0 = wrist, 4 / 8 / 12 / 16 / 20 = thumb to pinky tips. `P` = palm length (0 to 9).

- **ext(finger)**: total bend at the two upper joints. Under 40° = 1 (straight), over 110° = 0 (curled), blended between.
- Extension and pinch distances use MediaPipe's 3D "world" points, so they hold up as the hand turns.
- Directions use on-screen points. **Elevation** is the angle above horizontal: 0° sideways, 90° straight up.

All numbers are starting values, to be tuned on your recordings.

| Shape | Rules |
|---|---|
| **Rabbit** | index and middle ext > 0.7. Ring and pinky ext < 0.4. Index + middle elevation **> 60°**. Thumb tip within 0.6 `P` of the ring or pinky tip (adds to the score, not strictly required). |
| **Snail** | index and middle ext > 0.7. Ring and pinky ext < 0.4. Index + middle elevation **< 45°**. Between 45° and 60°, keep the current shape. |
| **Dog** | Hand axis (0→9) within 30° of horizontal. Index, middle, ring ext > 0.7. Neighbouring tips of those three within 0.45 `P`. Thumb within 45° of vertical, tip above the index knuckle by 0.35 `P`. |
| **Swan** | All five tips within 0.45 `P` of their centre. Tip centre more than 1.3 `P` from the wrist (so it isn't a fist). Hand axis elevation under 45°, including pointing downward. |

**Dog jaw:** not part of recognition. Jaw opening = angle between the middle finger and pinky, mapped from 10° (closed) to 35° (open). If your ring finger follows the pinky down, which is common, it still counts.

**Smoothing**

- One Euro filter on the points: steady when still, quick when moving.
- Each shape gets a 0–1 score, lightly averaged (about 100 ms).
- Enter a shape: score > 0.7 for 250 ms. Leave: score < 0.45 for 200 ms.
- Switch animals only if the new one leads by 0.2 for 250 ms.
- Tracking lost: hold the last pose 250 ms, then fade over 400 ms.
- All timings in milliseconds, so behaviour is the same at 20 or 60 fps.

**Left and right hands:** which way the animal faces comes from the geometry (wrist-to-knuckle direction; thumb side for the rabbit), not from MediaPipe's left/right label. Flipping has its own hysteresis.

## 4. Hand-to-animal transition

About 450 ms in, 350 ms back:

1. The hand shadow softens, as if drifting toward the flame.
2. The two blurred masks cross-blend before the threshold, so the outline **flows** from hand to animal instead of two pictures cross-fading.
3. The flame dips slightly at the midpoint.
4. The animal sharpens, then the eye opens (a hole that lets light through) and the ear or mouth settles.

Each animal is a small **rig** whose parts follow your hand, so it stays alive and in the same place at the same size.

| Animal | Parts that follow you | Small life |
|---|---|---|
| Rabbit | Ears follow index and middle; head sits on the pinched fingers | Nose and ear-tip twitch, blink |
| Dog | Ear follows thumb; lower jaw follows pinky | Blink, nostril |
| Snail | Antennae follow the two fingers; shell on the fist | Antenna bob, spiral cut lines |
| Swan | Head and beak at the pinch; neck curves down along the arm | Beak parts if the pinch loosens, blink |

## 5. Where the silhouettes come from

I draw them as original SVG path data, one file per animal, split into parts with pivot points. No downloaded or traced art.

**This is the biggest quality risk.** Hand-written paths may look stiff at first. `gallery.html` lets you review each one and request changes. If they still don't look good enough, you (or an illustrator) can draw them in Figma or Inkscape and we drop the paths into the same rig.

## 6. UI and exports

- Corners only: hint line at the bottom, "found 2/4", snapshot, record, sound toggle. A card on first discovery. Progress saved in the browser.
- Screens for: camera denied, no camera, model loading, too dark / no hand seen.
- **Snapshot:** PNG of the canvas (UI not included).
- **Clip:** up to 8 s through `MediaRecorder`. MP4 where the browser supports it, otherwise WebM.
- **GIF: I suggest skipping it.** 256 colours will band badly on a soft amber gradient and files get large. MP4 shares better.
- **Sound:** crackle synthesised with Web Audio, off by default.

## 7. Privacy

- The video element is never visible and never drawn to the canvas, including in the debug overlay (points and numbers only).
- Model and WASM are served from our own site.
- CSP limits network connections to our own origin; no analytics.
- Recorded clips and snapshots stay on your machine unless you share them.

## 8. Risks

| Risk | What happens | Mitigation |
|---|---|---|
| Dim or backlit room | Jittery or lost tracking | Smoothing, hold-then-fade, "more light" hint |
| Skin tones | Detection quality may vary; I can't verify this alone | Nothing depends on colour thresholds; test with several people before launch |
| Busy background, face behind hand | Occasional jumps | Track one hand, reject sudden teleports |
| **Side-on and pinched poses** | Hidden fingers get guessed, mainly dog and swan | Teach palm-to-camera versions in hints; tune on real recordings. Test early |
| Left vs right | Wrong facing | Geometry-based facing; test both |
| Rabbit / snail confusion | Wrong animal | Elevation rule with a dead zone |
| Performance | Below 30 fps | Camera at 640×480, mask at half resolution, detect only on new video frames, auto-lower quality |
| Mobile | Heat, small screen, one hand holds the phone | One-hand shapes work; two-hand shapes need the phone propped |
| iOS Safari | Autoplay, recording and GPU differences | WebGL2, format detection, a real-device test |

Fallback if a shape stays unreliable: replace its rules with a tiny classifier trained on your recorded points. I wouldn't start there.

## 9. Build order and what you test

I can't use your webcam or judge how it feels. I can unit-test the rules against recorded landmarks and check the page loads.

| Step | I build | You test |
|---|---|---|
| 1 | Own git repo, scaffold, camera, landmarks, debug overlay (`D`), record-a-pose key (`C`) | Points follow your hand, both hands, in day and lamp light. Note the fps. No requests leave the site. **Record each of the 4 shapes a few times, plus relaxed hands**, and save the files into `tests/fixtures` |
| 2 | Paper, candle, frame, hand shadow, depth | Does it look like a shadow? Is it mirrored the way you expect? Lag? Closer = bigger and blurrier? |
| 3 | Rabbit rules, state machine, morph, gallery | Try for 2 minutes: false triggers, flicker, speed of the switch, whether you like the art |
| 4 | Dog + jaw, snail, swan | Each shape 10 times with each hand; which ones get mistaken for which; jaw feel |
| 5 | Hints, counter, cards, snapshot, record | Open the exported files on your phone; clear storage and rediscover |
| 6 | Sound, textures, mobile, GitHub, Vercel | Real phone, iPhone if you can get one; hand the link to 2–3 people and watch without explaining |

I'll stop after each step for your feedback.

## What your OK covers

- Installing from npm: `@mediapipe/tasks-vision@0.10.35` (about 35 MB unpacked), `vite`, `typescript`, `vitest`.
- Downloading `hand_landmarker.task` (7.8 MB) from Google's official model storage, `storage.googleapis.com/mediapipe-models/`.
- Creating a new git repo in this folder and committing locally at each step.

Pushing to GitHub and deploying to Vercel wait for step 6, and I'll ask again then. The `gh` and `vercel` command-line tools aren't installed; the easiest route is that you create an empty GitHub repo and import it in the Vercel dashboard.
