# T-001 Project scaffold

Phase: 0 Foundations · Depends on: none · Spec: "Platform and tech"

## Goal
Create the repository and toolchain every other task builds on.

## Do
- `git init`, default branch `main`.
- Vite + React 19 + TypeScript (`strict`, `noUncheckedIndexedAccess`), pnpm, Node 24 (pin in `.nvmrc` and `package.json#engines`).
- Runtime deps: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `zustand`.
- Dev deps: ESLint (typescript-eslint, react-hooks), Prettier, Vitest, `@playwright/test`.
- Scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `e2e`, and `check` (typecheck + lint + test).
- Folder layout (create with placeholder `index.ts` files where needed):
  ```
  src/app/        root component, providers
  src/game/       store, save, flow state machine, content config
  src/world/      R3F scene: forest, hangars, player, camera
  src/puzzles/<station-id>/  logic.ts, stage.ts, View.tsx, logic.test.ts
  src/phone/      in-game phone UI
  src/audio/      Web Audio engine
  src/i18n/       en.json, ru.json, loader
  src/ui/         shared HUD components
  src/debug/      dev-only tools (tree-shaken from prod)
  public/assets/  shipped, optimized assets
  assets-src/     raw sources (see T-052 for LFS decision)
  tools/          node scripts (asset pipeline, capture)
  tests/e2e/      Playwright specs
  docs/decisions/ ADRs
  ```
- `.gitignore` must include `node_modules`, `dist`, `.meshy/` (Meshy CLI session, see T-050), `.env*`, `test-results`, `playwright-report`.
- No open-source licence (owner decision, T-008). Add a `COPYRIGHT` file: all rights reserved; anyone may play the game at its public URL; the source is published to read, not to copy or reuse. The owner supplies the exact wording and name. `README.md` stub with run instructions and the same short notice.
- `CLAUDE.md` for agents: stack, folder layout, commands, "puzzle logic stays framework-free", "all user text via i18n keys", "station ids are system names, never reindeer names", "no network calls at runtime".
- `docs/decisions/0001-stack.md`: ADR recording the stack from TASKS.md and why (UI-heavy web game, small download, static hosting, Godot/Unity web exports rejected for size and mobile load).
- One placeholder R3F canvas rendering a cube, to prove the toolchain.

## Out of scope
CI (T-002), any game code.

## Acceptance
- [ ] `pnpm install && pnpm check && pnpm build` pass on a clean clone.
- [ ] `pnpm dev` shows the cube; no console errors.
- [ ] `pnpm e2e` runs one smoke test (page loads, canvas present) in Chromium and WebKit.
- [ ] `.meshy/` is ignored (`git check-ignore .meshy/x` succeeds).
