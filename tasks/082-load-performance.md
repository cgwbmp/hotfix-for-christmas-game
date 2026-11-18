# T-082 Load and runtime performance

Phase: 5 · Depends on: T-061, T-072 · Spec: "Platform and tech", "Open risks" #4

## Goal
Hit the T-006 load budgets with all final content.

## Do
- Bundle analysis (`rollup-plugin-visualizer`); code-split puzzles, debug, cutscene; tree-shake drei imports.
- Cache headers are fixed by GitHub Pages; rely on content-hashed filenames. Optional service worker for offline replay only if it stays simple and doesn't risk stale builds (ADR if added).
- Preload/prefetch hints for cold-open assets and the base music layer.
- Memory: dispose geometries/textures/materials on overlay close; no growth over a full run (Chrome heap snapshot before/after).

## Acceptance
- [ ] Budget table in `docs/budgets.md` updated with measured values; all pass.
- [ ] CI bundle-size check uses final budgets.
