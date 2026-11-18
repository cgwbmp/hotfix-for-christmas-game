# T-002 CI and deploy

Phase: 0 · Depends on: T-001 · Spec: "Platform and tech"

## Goal
Every push is checked; `main` deploys to GitHub Pages as a static site.

## Do
- GitHub Actions workflow `ci.yml` on push and PR: install (pnpm cache), `typecheck`, `lint`, `test`, `build`, `e2e` (Chromium + WebKit + one mobile-landscape emulation project), upload Playwright report on failure.
- Bundle size check: fail if JS (gzip) exceeds the budget in `docs/budgets.md` (T-006). Until T-006 lands use 400 KB gzip for JS.
- `deploy.yml`: on push to `main`, build and deploy to GitHub Pages. Configure Vite `base` from an env var so forks deploy under their own path.
- PR preview is optional; do not add third-party services.
- Dependabot (or Renovate) config for npm and actions, weekly.

## Out of scope
Creating the GitHub repo, pushing and enabling Pages: owner does that in T-009. Draft the commands in the README.

## Acceptance
- [ ] Workflows pass `actionlint` (run locally via `npx actionlint` or document if unavailable).
- [ ] Built site works when served from a sub-path (`pnpm build && pnpm preview --base /hotfix/` smoke test in e2e).
- [ ] README documents how to enable Pages for the repo.
