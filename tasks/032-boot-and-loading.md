# T-032 Boot and loading

Phase: 1 · Depends on: T-010, T-018 · Spec: "How a session goes" step 1, "Platform and tech"

## Goal
Get from URL to cold open fast, with no title menu.

## Do
- Minimal inline loader (CSS only, in `index.html`): game title + progress bar, in the detected language. Not a menu; it disappears when the forest scene and base music layer are ready.
- Preload only what the cold open needs; puzzles and their art are code-split and lazy-loaded with prefetch on idle.
- WebGL 2 capability check before mounting the canvas; unsupported → friendly static page (i18n) explaining requirements (full robustness in T-081).
- `<noscript>` message.

## Acceptance
- [ ] Time to playable within T-006 budgets on throttled "Fast 4G" in Playwright (Chromium CDP throttling).
