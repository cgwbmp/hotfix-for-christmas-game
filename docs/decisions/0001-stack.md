# ADR 0001: Stack

Status: accepted (2026-11-18, recorded in T-001)

## Context

Hotfix for Christmas is a short solo web game (SPEC.md). Most of what the player touches is 2D UI: an in-game phone and nine logic puzzles. The 3D part is one small forest clearing seen from above. It must be a static site with no server, shared by link, that loads fast on phones in landscape, and it must make no third-party requests at runtime.

## Decision

| Area | Choice |
|---|---|
| Language and build | TypeScript (strict, `noUncheckedIndexedAccess`), Vite, pnpm, Node 24 |
| 3D | three.js via React Three Fiber, drei, postprocessing. No physics engine: circle-vs-box collision |
| UI and puzzles | React 19; puzzles in DOM/SVG; puzzle logic in plain TS |
| State and save | zustand, persisted to localStorage with a versioned schema |
| Audio | Web Audio API directly; music and SFX synthesized from code |
| Assets | GLB with meshopt + KTX2 via gltf-transform (after the gameplay gate) |
| Text | `en.json` / `ru.json` with typed keys |
| Tests | Vitest for logic and solvers; Playwright for e2e; axe-core for accessibility |
| CI and hosting | GitHub Actions to GitHub Pages |

## Why

- **UI-heavy game.** The phone and puzzles are forms, drag-and-drop and SVG. React and the DOM give accessibility, text layout, i18n and pointer handling for free; a game engine would have to rebuild them on a canvas.
- **Small download.** three.js plus React is a few hundred KB gzip. Godot and Unity web exports start at tens of MB and load slowly on mobile, which breaks the "playing within 30 seconds" goal.
- **Static hosting.** Vite outputs plain files that GitHub Pages can serve with no server.
- **One language end to end.** Puzzle logic, solvers and tests share TypeScript with the UI, so every stage gets a solver test.
- **No physics engine.** Movement is walking on a flat clearing; circle-vs-box collision is a few dozen lines and avoids a large WASM dependency.

## Rejected

- **Godot / Unity web export:** download size and mobile load time; weaker DOM accessibility for text-heavy UI.
- **Plain three.js without React:** the 2D UI would need a separate framework anyway; R3F keeps one component model.
- **Phaser or other 2D engines:** the forest is 3D by spec.

## Consequences

- three.js is the largest dependency (~300 KB gzip with R3F); the JS budget (T-006) has to account for it, and puzzles are code-split.
- TypeScript is pinned to 6.0 because typescript-eslint 8 does not yet support TypeScript 7.
