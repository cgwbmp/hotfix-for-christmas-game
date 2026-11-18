# Hotfix for Christmas

Static web game: a walkable three.js forest with nine DOM/SVG puzzles and an in-game phone. Brief: `SPEC.md`. Task board and how to work a task: `TASKS.md`; each task's scope lives in `tasks/`. Stack reasons: `docs/decisions/0001-stack.md`.

## Commands

`pnpm check` (typecheck + lint + unit tests) must be green before a task goes to `review`. `pnpm e2e` builds and runs Playwright. Other scripts are in `package.json`.

## Layout

- `src/app/` root component and providers
- `src/game/` store, save, flow state machine, station and script data
- `src/world/` R3F scene: forest, hangars, player, camera
- `src/puzzles/<station-id>/` `logic.ts`, `stage.ts`, `View.tsx`, `MechanicLoop.tsx`, `logic.test.ts`
- `src/phone/` in-game phone UI · `src/audio/` Web Audio engine · `src/i18n/` `en.json`, `ru.json`, loader
- `src/ui/` shared HUD · `src/debug/` dev-only tools, behind `import.meta.env.DEV`
- `public/assets/` shipped assets · `assets-src/` raw sources · `tools/` node scripts
- `tests/e2e/` Playwright · `docs/decisions/` ADRs

## Rules

- **Puzzle logic is framework-free.** `logic.ts` and `stage.ts` import no React, three or zustand, so they stay pure and unit-testable.
- **All player-facing text goes through i18n keys.** JSX holds keys, never literal strings; `en.json` defines the key type.
- **Station ids are sleigh-system names** (`engine`, `stabilizers`, `gift-list`, `stealth`, `route`, `filter`, `weather`, `comms`, `navigation`). Reindeer names live only in i18n, so a rename is a text change. The `navigation` reindeer's name renders through the redaction selector until solved.
- **The running game is offline.** Every request goes to the site's own origin: no CDNs, analytics, fonts from third parties or AI calls. Music and SFX are synthesized in code, never loaded as files.
- **Open decisions go in `docs/decisions/`** as a short ADR, and in the task report.
