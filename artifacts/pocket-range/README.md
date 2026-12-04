# POCKET RANGE

POCKET RANGE is a mobile-first, one-thumb golf driving-range PWA. Swipe from the ball to set power, aim, and shot shape; use **Controls** for the equivalent sliders and buttons. The app shows a deterministic, simplified flight and simulated carry, offline distance, and target points. **Session** keeps whole-session totals and the latest 20 shot inputs on this device. `/kit` is the same app's component and token workshop.

This is a static vanilla-JavaScript app. It does not use a backend, account, database, external runtime service, or real golf-physics model.

## Run and check

The managed **Project** workflow is the normal development entry point. For direct commands from the workspace root:

```sh
pnpm --filter @workspace/pocket-range test
PORT=22144 BASE_PATH=/ pnpm --filter @workspace/pocket-range build
```

The Vite config requires `PORT` and `BASE_PATH`; the managed artifact workflow supplies them. The production output is `artifacts/pocket-range/dist/public/`.

## App structure

- `src/simulation/shot.js` — pure input normalization, deterministic shot model, and target scoring.
- `src/input/SwipeGesture.js` — pointer gesture interpretation and touch/mouse fallbacks; it does not simulate or render.
- `src/shot/ShotPlayer.js` and `src/range/RangeRenderer.js` — playback timing and Canvas 2D drawing.
- `src/session/SessionStore.js` — local persistence, recovery behavior, and session totals.
- `src/components/` — shared Button, SegmentedControl, Slider, MetricCard, Chip, BottomSheet, and Toast modules.
- `src/ui/` — result and session views, including the dispersion chart's text alternative.
- `src/kit/` — `/kit`, shared-token editing, contrast checks, and Inspect.
- `src/styles/tokens.css` — design tokens, including color, spacing, type, radii, shadows, and motion.
- `src/pwa/` and `build/pwa.js` — production-only service-worker registration and generated offline cache.
- `tests/` — unit and behavior checks for accessibility, gestures, offline support, sessions, shots, and themes.

See [BUILD_NOTES.md](./BUILD_NOTES.md) for the model, accessibility and browser constraints, and validation status.
