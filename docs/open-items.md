# Open items from the implementation run (2026-11-18)

Things that were requested by a task but are not done, only partly done, or not verified. The task board (`TASKS.md`) shows status; this file says why.

## Needs the owner

- **COPYRIGHT** has placeholder name and wording (T-001, T-008).
- **T-008, T-009** are owner tasks; not started. CI has never run on GitHub (no remote).
- **T-034** is blocked on T-009 (where the playtest build is hosted). The `?playtest` mode and `docs/playtest.md` are built.
- **Start over / ending card after reload** (T-030) are proposals for the T-042 gate: the card reopens from a star button; "Start over" clears the save after a confirm.
- **Story beats review** (T-016): the owner has not reviewed the EN script. Read it at `?debug=script` on a dev build. The RU text is a draft until T-084.
- **JS budget vs post-processing** (T-006, docs/budgets.md): a clay post stack measured 481 KB gzip, over the 400 KB budget.
- **T-042 questions recorded in tasks**: re-entering solved hangars (none for now), skipping the cold open after finishing, cutscene skip, start over.

## Not verified

- **CI has never run** (no GitHub repo yet). Locally the whole suite is green. Timings: about 12 minutes for the suite on one machine with 2 workers, and 1.6–2.6 minutes for the full-run test per project. T-033 wants the full run under 5 minutes in CI: met per project, but unmeasured in CI.

- **actionlint** was not run on the workflows (no local install; downloading it was declined) (T-002).
- **Manual checks not done**: movement feel at 30/60/120 fps with real throttling (unit-tested only, T-011); listening to the music and SFX (T-018); real-device phone play (T-012).
- **Frame rate on real hardware**: headless Chromium uses software GL (5–15 fps), so no fps number is meaningful yet (T-006, T-010).
- **Firefox** is covered only by smoke, language and share tests (full device QA is T-083). Share copies link and picture in desktop Chromium, WebKit and Firefox; on touch devices it opens the share sheet where supported.
- **Fullscreen on first tap** (T-012) and the iOS silent switch / interrupted audio (T-019) need a real phone.
- **Time to playable** (T-032) was measured on a local `vite preview` (gzip) with Chromium's network throttling, not on GitHub Pages.

## Known limitations


- **Preview bubble over puzzles at 640×360**: Pip's preview can cover the bottom-right of a puzzle board for a few seconds. Taps pass through it. Placement belongs to T-059.
- **Navigation stage uses a loop block, not ×2**: a "×2 next block" never saves a slot (×2 + F = F + F), so the finale stage could not need it. Recorded in `src/puzzles/navigation/stage.ts`.
- **e2e allow-list**: two console messages are allowed (ADR 0003): R3F's `THREE.Clock` deprecation and headless GPU driver noise.
