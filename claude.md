# CLAUDE.md — 360 Spatial Audio Prototyping MVP

## What this is
A browser-based tool for prototyping 360° spatial audio. Three capabilities, one engine:
1. **Author**: place and move sound sources in a 3D scene.
2. **Playback**: 360 video with a spatial audio bed the user can look around in.
3. **Interactive**: live scenes where sources react to user input in real time.

MVP mindset: prove the audio experience first. No auth, no backend, no persistence beyond
export/import of a scene JSON — unless explicitly asked.

## Stack
- Vite + React 18 + TypeScript (strict mode)
- Three.js for the 3D scene and 360 video sphere
- Web Audio API (native) for spatialization — no wrapper libraries like Howler
- Omnitone for ambisonic (FOA) decoding on 360 video beds
- Zustand for app state
- Vitest for tests

## Commands
- `npm run dev` — Vite dev server
- `npm run build` — type-check + production build
- `npm run test` — Vitest
- `npm run lint` — ESLint + Prettier check

## Architecture rules
- **The audio engine is plain TypeScript, isolated in `src/audio/`. React never touches
  an AudioContext, node, or buffer directly.** Components talk to the engine through a
  small imperative API (`engine.addSource()`, `engine.setListenerPose()`); Zustand holds
  only serializable scene state. Reason: React re-renders must never create, destroy, or
  reconfigure audio nodes.
- Exactly one `AudioContext` for the whole app, created lazily on first user gesture.
  Never construct it at module load — browsers will suspend it (autoplay policy).
- Spatialization: `PannerNode` with `panningModel: 'HRTF'` and `distanceModel: 'inverse'`
  for object sources. Equal-power panning is not acceptable for this product.
- Every frame, copy the Three.js camera pose to the `AudioListener` via the
  `positionX/forwardX/upX` AudioParams (use `setTargetAtTime` with ~0.02s smoothing,
  never direct `.value` writes — direct writes zipper/click).
- Coordinate convention: Three.js right-handed, Y-up, meters. Web Audio uses the same —
  pass coordinates through unchanged. Never introduce a second convention or ad-hoc
  axis flips; if audio "sounds mirrored," the bug is elsewhere.
- 360 video: video texture on an inverted sphere; audio bed decoded from first-order
  ambisonics via Omnitone, rotated by the camera quaternion. Object sources layer on
  top through the same destination.
- Scene documents are plain JSON, versioned with a `schemaVersion` field from day one.

## Conventions
- TypeScript strict; no `any`, no `@ts-ignore` without a one-line justification comment.
- Files: `src/audio/` (engine), `src/scene/` (Three.js), `src/ui/` (React), `src/state/`
  (Zustand stores), `src/types/` (shared types).
- Audio math (vector transforms, gain curves, pose interpolation) lives in pure functions
  in `src/audio/math.ts` — this is the code we unit test, since AudioContext itself can't
  run in Vitest.
- Prefer `AudioParam` automation over per-frame JS value setting.

## Gotchas (learned the hard way — do not relearn)
- Safari: still needs the context resumed inside the same call stack as the user gesture,
  and decodes fewer codecs — ship audio as AAC (.m4a) or WAV, not Ogg.
- Never create/connect nodes inside the render loop. Pool sources; reconfigure, don't
  rebuild.
- Media elements feeding `MediaElementAudioSourceNode` must be same-origin or served with
  CORS headers, or the output is silent with no error.
- A `PannerNode`'s HRTF convolver is expensive — cap simultaneous HRTF sources (~16) and
  fall back gracefully; warn in the UI, don't crash.
- Disconnected nodes are only GC'd when nothing references them — the engine must
  explicitly `disconnect()` and drop references on source removal.

## Verification
- After any change to `src/audio/`, run `npm run test` and state what you actually
  verified vs. what needs a listening check in the browser (audio correctness often
  can't be asserted in tests — say so explicitly).
