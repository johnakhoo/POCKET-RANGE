# POCKET RANGE

A mobile-first, one-thumb golf driving range for the phone browser, built as a static vanilla-JavaScript web app.

## Run & Operate

- Use the managed `artifacts/pocket-range: web` workflow for the app.
- The app must not depend on the shared API server or database.

## Stack

- Plain HTML, CSS and JavaScript ES modules.
- Canvas 2D for range rendering and, in the shot phase, flight.
- Vite is development/build tooling only, not an application framework.

## Where things live

- `artifacts/pocket-range/` contains the static app.
- The API, database libraries and mockup sandbox are unrelated scaffold; do not wire them into this app.

## Architecture decisions

- Preserve separation of simulation, rendering and reusable UI modules.
- No external runtime network dependencies, including hosted fonts.
- Future distances must say "simulated"; do not claim real golf physics or universal haptics.
- Session totals cover all shots since Reset, while dispersion and saved shot details retain only the latest 20. This prevents totals dropping as old detail records expire.
- Unreadable saved sessions must be left untouched until explicit Reset. Storage failures must be visible; in-memory play may continue without pretending it was saved.
- Offline caching is production-only so stale cached modules cannot interfere with live development. Cache both route chunks together, and let old tabs close before activating an update rather than reloading during a shot.

## Product

The user specified six phases: shell/components; shot gesture and deterministic replay; session sheet; `/kit`; accessibility/responsive/PWA; validation and build notes.

## User preferences

- Build one phase at a time. After each phase, check at 390×844, fix issues, then stop with a three-line summary and what to try on the phone. Wait for "continue".
- Do not introduce React, TypeScript, JSX, React Native, Tailwind, UI libraries or animation libraries into this app.
- Static only: no backend, accounts or database; later session persistence uses localStorage.
- Every color, spacing step, radius, type size, shadow and motion duration/easing belongs in `tokens.css`.
- One reusable component module each for Button, SegmentedControl, Slider, MetricCard, Chip, BottomSheet and Toast; `/kit` must reuse them.
- Minimum 44px touch targets, safe-area support, light/dark system themes, and graceful browser API fallbacks.
- Preserve the priority order: shot/replay, accessible alternatives, shared components with `/kit` and Inspect, then tweaks and copying.

## Gotchas

- Do not jump to later phases without the user's "continue".
- Publishing and offline-after-publish verification belong to the final phase, not the initial shell.

## Pointers

- The user's full brief was uploaded as `Pasted-Build-an-original-polished-mobile-first-Progressive-Web_1796338597997.txt`; preserved conversation files may live under `.local/conversation-workspace/files`.
