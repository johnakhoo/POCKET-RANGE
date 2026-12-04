# POCKET RANGE

A mobile-first, one-thumb golf driving range for the phone browser. Swipe from the ball to set power, aim, and shot shape, then review simulated carry and session dispersion. The project also includes a shared component and token workshop at `/kit`.

## What it does

- Swipe-to-hit gestures with Power, Aim, Shape, and Hit controls as an accessible alternative.
- Deterministic, simplified shot flight, simulated distances, target scoring, and exact replay. It is not real golf physics.
- Session totals and dispersion, with the latest 20 shot inputs stored locally in the browser. No backend, account, or database.
- A `/kit` page that reuses the app’s components and design tokens, with Inspect and live theme tweaks.
- A production service worker that caches the app shell and `/kit` assets for supported offline use after an online visit.

## Run and test

From the repository root, run the app using the Replit **Project** workflow. For direct commands:

```sh
pnpm --filter @workspace/pocket-range test
PORT=22144 BASE_PATH=/ pnpm --filter @workspace/pocket-range build
```

Vite requires `PORT` and `BASE_PATH`; the managed workflow supplies them.

## Project files

- [POCKET RANGE app](artifacts/pocket-range/)
- [App README](artifacts/pocket-range/README.md)
- [Build notes](artifacts/pocket-range/BUILD_NOTES.md)

The build notes document the architecture, gesture and simulation formulas, accessibility choices, browser limitations, and validation coverage.
