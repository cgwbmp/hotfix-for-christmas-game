# T-007 Debug and QA tools

Phase: 0 · Depends on: T-003, T-005 · Spec: none (tooling)

## Goal
Make every game state reachable in seconds for development, playtests and e2e tests, with zero cost in production.

## Do
- Dev-only panel (`?debug` in dev builds; stripped from prod via `import.meta.env.DEV`): jump to flow state, mark any station solved/unsolved, give all fragments, reset save, toggle perf overlay, teleport to a station, skip cold open.
- `window.__game` test hook (dev and e2e builds only) exposing read-only state and a few commands for Playwright.
- Build flag `VITE_E2E=1` keeps the hook in an e2e build of the production bundle.

## Acceptance
- [ ] `pnpm build` output contains no debug panel code (grep the bundle for a marker string in CI).
- [ ] Playwright can read flow state via the hook in the e2e build.
