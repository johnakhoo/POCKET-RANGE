# POCKET RANGE — build notes

## Architecture and boundaries

This is a static HTML/CSS/ES-module application. Vite only serves and bundles it; it is not a runtime framework. There is no API server, account system, database, external runtime dependency, or network-dependent feature.

The shot model is deliberately pure and separate from both gesture interpretation and rendering. `SwipeGesture` maps pointer/touch/mouse input to normalized settings; `simulation/shot.js` maps those settings to a repeatable trajectory and score; `ShotPlayer` schedules frames; `RangeRenderer` draws them on Canvas 2D. `SessionStore` persists normalized inputs and cumulative statistics, while `SessionView` formats them and draws an accessible SVG dispersion plot.

The seven modules in `src/components/` are shared directly by the range and `/kit`. CSS tokens live in `tokens.css`; theme editing derives values from defaults rather than compounding successive edits. This keeps the kit representative of the app instead of creating a second component library.

## Design tokens

Warm paper surfaces and forest-green controls establish the sports-instrument look; a restrained accent identifies focus and selected states. Light and dark values follow `prefers-color-scheme`. Color, spacing, type, radius, shadow, and motion values are CSS custom properties. Interactive controls target at least 44 CSS pixels, and layouts account for safe-area insets. Reduced-motion tokens set transitions to zero; shot playback also jumps to its final state rather than animating.

## Gesture and shot model

- A swipe needs at least 36 CSS pixels of upward travel. Power scales with path length and stage height, then clamps to 5–100.
- Aim uses the swipe direction (`atan2(horizontal, upward)`), a 0.7 gain, a 2.5-degree dead zone, and a ±20-degree clamp.
- Shape comes from the maximum signed deviation of the path from its start-to-end chord. A 0.05 dead zone and ±1 clamp prevent tiny hand movement from becoming a curve.
- Simulated carry is club maximum carry multiplied by power fraction: wedge 110, 7 Iron 170, or driver 270 yards.
- Offline distance is `tan(aim) × carry + shape × carry × 0.12`. These values are game-like outputs, not real golf physics.
- Flight samples use a fixed `1/60`-second step. The arc is a deterministic parabola with an apex of 19% of carry; the endpoint is assigned exactly so identical inputs replay to the same landing.
- Five target greens are centered at 50, 100, 150, 200, and 250 simulated yards. Points are based on Euclidean landing distance from each target; misses score zero.

Replay stores and reuses the normalized inputs, not a second independently calculated shot. Replay is not counted as a new session shot.

## Session and accessibility choices

The session keeps all-time-in-session count, best/average carry, green count, and points, plus details for only the latest 20 shots. Storage contains normalized inputs for those 20 shots and aggregate totals. Reset is confirmed. Corrupt or unsupported saved data is preserved until the user explicitly resets; blocked reads/writes are surfaced in the Session sheet rather than described as saved.

Controls duplicate the swipe's functionality. The app uses semantic regions, labeled controls, visible focus, a skip link, keyboard-operable dialogs and sheet snapping, focus management, and a text summary for the dispersion chart. The canvas has a descriptive accessible name and a text alternative. Color is not the only way to distinguish the latest landing. Reduced-motion mode suppresses animated flight and sheet motion.

## Browser APIs and limitations

- Canvas 2D is required for the range drawing; when unavailable, the app exposes a fallback message and disables hitting.
- Pointer Events are preferred. Touch and mouse fallbacks are present for swipe input; the session sheet also has a touch fallback.
- `localStorage` may be unavailable, blocked, or contain unreadable data. In-tab play can continue, but the app warns that it may not survive reload.
- Haptics use `navigator.vibrate` only when present. iOS Safari does not support this API, and vibration is never required for feedback.
- Service workers require a secure context (normally HTTPS or localhost) and can be denied by browser policy or private browsing. Registration failures are intentionally quiet.
- Install prompts and “Add to Home Screen” options are controlled by each browser and platform; the app does not promise a native iOS or Android app.
- The production service worker caches the shell and code-split `/kit` assets together after a successful online install. Development preview is deliberately not cached. Clearing site data removes both the offline cache and locally saved shots.

## Validation status

Validated in this working copy:

- `pnpm --dir artifacts/pocket-range test` — 38 checks passed, 0 failed.
- `PORT=3000 BASE_PATH=/ pnpm --dir artifacts/pocket-range build` — production build completed; it emits the app shell, route chunks, manifest, icons, and service worker.
- Tests cover gesture interpretation and clamping, deterministic replay and fixed-step samples, target scoring, session persistence and failure recovery, contrast and reduced-motion logic, service-worker route/cache boundaries, registration fallbacks, and manifest icon dimensions.
- Headless Chromium at 320×780, 375×812, 390×844, 430×932, and 844×390 — no horizontal overflow.
- Browser smoke flow — Controls → Hit → one session record → reload; `/kit` Inspect toggle, live radius-token change and manual-copy fallback; reduced-motion keyboard sheet snapping.

Not verified in this run:

- A fresh physical-device or screen-reader pass. The headless keyboard check covered the sheet's ArrowUp snap control, not every keyboard path.
- Installation and offline launch from the published deployment. The project was inspected in a working copy, where launch/publish operations are unavailable; these checks require the approved changes to be merged and the app to be published.
- Real-world haptics, which are browser/device dependent and unavailable in iOS Safari.

The 38 checks are automated tests, not proof of every browser/device combination. Publish-time offline behavior must be confirmed on the deployed HTTPS URL after an online visit.
