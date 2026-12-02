# Hotfix for Christmas

A short, cozy browser game: Santa is locked in his office by an over-eager AI security system, and you, Mary Claus, free nine reindeer by solving nine small logic puzzles.

**Rights:** all rights reserved. You may play the game for free and read this source, but not copy or reuse it. See [COPYRIGHT](COPYRIGHT).

## Run locally

Requires Node 24 (`.nvmrc`) and pnpm.

```sh
pnpm install
pnpm dev        # local dev server
pnpm check      # typecheck + lint + unit tests
pnpm build      # production build into dist/
pnpm exec playwright install chromium webkit   # once, for e2e
pnpm e2e        # Playwright end-to-end tests
```

The brief is in [SPEC.md](SPEC.md) and the build plan in [TASKS.md](TASKS.md).

## Accessibility

- **Keyboard:** every puzzle plays from the keyboard. Arrow keys move a cursor (the focus ring) between the pieces, Enter or Space acts as a tap, Esc goes back to the forest, and Tab reaches every button, the phone and the language and sound controls. Each puzzle shows its own keys once you press one (ADR 0019 has the full map). In the forest, walk with WASD or the arrow keys and press Enter at a door.
- **Screen readers:** buttons, puzzle pieces and phone messages have labels, and new chat messages are announced politely (not over a puzzle). The 3D forest itself is not expected to be playable with a screen reader: walking to the hangars needs sight of the scene.
- **Colour, motion, zoom:** no puzzle state relies on colour alone, nothing flashes, `prefers-reduced-motion` turns off the camera's drift, plaque flips, particles and the interface's pops and wiggles, and the puzzle screens work at 200 % browser zoom. Measurements and stills: [ADR 0019](docs/decisions/0019-accessibility.md), `docs/art/t080/`.

## CI and deploy

- `.github/workflows/ci.yml` runs on every push and pull request: typecheck, lint, unit tests, production build, dev-code leak check (`pnpm check-bundle`), JS size budget (`pnpm check-size`), asset budgets, and Playwright e2e (Chromium, WebKit, mobile landscape, sub-path build).
- `.github/workflows/deploy.yml` builds `main` and deploys it to GitHub Pages. The site is built with `BASE_PATH=/<repo-name>/`, so a fork deploys under its own path.
- Workflow lint: run `actionlint` (https://github.com/rhysd/actionlint) locally before changing workflows; it was not run when they were written (no local install).

### Publish to GitHub Pages (owner, T-009)

```sh
# Create the repository on GitHub first (private or public, see T-009), then:
git remote add origin git@github.com:<owner>/<repo>.git
git push -u origin main
```

Then, in the repository on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The next push to `main` (or a manual run of "Deploy to GitHub Pages" under Actions) publishes the site at `https://<owner>.github.io/<repo>/`.

## More scripts

- `pnpm build:e2e`: production build with the test hook (`window.__game`) into `dist-e2e/`; used by `pnpm e2e`.
- `pnpm build:playtest`: build with the local-only `?playtest` stats mode into `dist-playtest/` (see `docs/playtest.md`).
- `pnpm check-size`, `pnpm check-bundle`, `pnpm check-assets`: JS budget, no dev code in the release bundle, asset budgets.
- Dev-only tools: `?debug` (debug panel), `?perf` (perf overlay), `?debug=script` (whole script, EN beside RU).

Screenshots: `docs/screenshots/` (grey-box overview next to `references/world.jpeg`, share picture).
