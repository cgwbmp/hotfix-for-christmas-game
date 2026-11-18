# Hotfix for Christmas: task index

Brief: [SPEC.md](SPEC.md). Each task lives in [`tasks/`](tasks/). This file is the index and the status board.

Decided 2026-11-18:
- **"AA-level"** means a polish and quality bar within the spec's scope. It does not add content: the spec's out-of-scope list still holds.
- **The MVP uses placeholder visuals only.** Meshy and all final art start after the gameplay-approval gate (T-042).
- **Tasks are written for AI agents** (Claude Code). Owner-only steps are marked "(human)" or "owner decides".
- **Rights:** no open-source licence. All rights reserved: free to play, source public to read, not free to copy (T-008).
- **Meshy:** private-licence plan, so the owner owns the generated assets.
- **Music and SFX:** composed by Claude as code and synthesized in the browser. No audio files and no third-party audio tool.
- **Rudolph** is replaced by **Nova**, the redacted reindeer: Snowall blanked her name as "sensitive data", and solving navigation reveals it. She navigates by star-tipped antlers.

## Stack

| Area | Choice |
|---|---|
| Language and build | TypeScript (strict), Vite, pnpm, Node 24 |
| 3D world | three.js through React Three Fiber, drei and postprocessing. No physics engine: circle-vs-box collision |
| UI, phone and puzzles | React 19, with puzzles in DOM/SVG. Puzzle logic is pure TS with no framework imports |
| State and save | zustand, persisted to localStorage with a versioned schema |
| Audio | Web Audio API directly. Music is a sequencer that plays a score written by Claude, with all tracks on one clock. SFX are synthesized from parameters |
| Assets | GLB built with meshopt and KTX2 via gltf-transform. Station backdrops are rendered from the same scene |
| Visuals | Meshy CLI (project skill `.claude/skills/meshy-3d-generation`), only after T-042 |
| Text | `en.json` and `ru.json` with typed keys |
| Tests | Vitest, with a solver test for every puzzle stage. Playwright for desktop and mobile-landscape e2e. axe-core for accessibility |
| CI and hosting | GitHub Actions, deploying to GitHub Pages. Static site, no server |
| Rights | All rights reserved (`COPYRIGHT` file, no `LICENSE`). Third-party notices ship with the site |

Why this stack: the game is mostly 2D UI (the phone and nine puzzles) over one small 3D clearing, and it must be a static site that loads fast on phones. A JS 3D library with React UI fits that better than an engine's web export. Godot and Unity web builds weigh tens of MB and load slowly on mobile. The full reasoning goes in ADR `docs/decisions/0001-stack.md` (T-001).

## Definition of done ("production ready")

- Every acceptance box is ticked in each task file, and `pnpm check` and the CI e2e suite are green.
- The budgets in [`docs/budgets.md`](docs/budgets.md) (T-006) are met. Devices that could not be measured are listed as unconfirmed.
- It works in the latest two versions of Chrome, Edge, Firefox and Safari, on iOS Safari 17+ and on Android Chrome (T-083).
- No requests go to third-party origins, there are no cookies and no tracking, and the CSP has no violations (T-085).
- axe-core reports no serious or critical issues. Nothing relies on colour alone or sound alone. Puzzles can be played with the keyboard if you approve that (see open questions) (T-080).
- The owner has signed off every rights item (T-008), proofread the RU text (T-084), and approved the release playtest (T-087).

## How to work a task

1. Check that every task in "Depends on" is `done`, then set this task to `in-progress` here.
2. Read the spec sections the task names and the task file. Stay inside its scope and do not touch other tasks' files.
3. Record any decision that the spec leaves open in `docs/decisions/` and mention it in the PR.
4. Set the task to `review` when its acceptance criteria pass. The owner sets it to `done`.

Statuses: `todo`, `in-progress`, `review`, `done`, `blocked (reason)`.

## Phase 0: Foundations

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-001 | [Project scaffold](tasks/001-project-scaffold.md) | none | review |
| T-002 | [CI and deploy](tasks/002-ci-cd.md) | T-001 | review |
| T-003 | [Game state and save system](tasks/003-save-system.md) | T-001 | review |
| T-004 | [Localization (EN/RU)](tasks/004-i18n.md) | T-001 | review |
| T-005 | [Content model and game flow state machine](tasks/005-content-model-and-flow.md) | T-003 | review |
| T-006 | [Performance budgets and device matrix](tasks/006-performance-budgets.md) | T-001 | review |
| T-007 | [Debug and QA tools](tasks/007-debug-tools.md) | T-003, T-005 | review |
| T-008 | [Legal and licensing check (owner decisions)](tasks/008-legal-and-licensing-check.md) | none | todo |
| T-009 | [GitHub repo and MVP visibility (human)](tasks/009-github-repo-and-visibility.md) | T-001, T-002 | todo |

## Phase 1: Grey-box MVP (placeholder visuals)

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-010 | [Forest grey-box scene](tasks/010-forest-greybox.md) | T-005, T-006 | review |
| T-011 | [Player movement and collision](tasks/011-player-movement.md) | T-010 | review |
| T-012 | [Touch controls and orientation](tasks/012-touch-and-orientation.md) | T-011 | review |
| T-013 | [Hangar plaques, proximity and entering](tasks/013-station-interaction.md) | T-010, T-011, T-005 | review |
| T-014 | [Puzzle shell and puzzle module contract](tasks/014-puzzle-shell.md) | T-003, T-004, T-013, T-015 | review |
| T-015 | [In-game phone](tasks/015-phone-ui.md) | T-004, T-005 | review |
| T-016 | [Script: all game text in EN and RU](tasks/016-script-text.md) | T-004, T-005 | review |
| T-017 | [Cold open](tasks/017-cold-open.md) | T-015, T-016, T-011, T-019 | review |
| T-018 | [Audio engine (synthesized music and SFX)](tasks/018-audio-engine.md) | T-005 | review |
| T-019 | [Audio autoplay unlock](tasks/019-audio-unlock.md) | T-018 | review |
| T-020 | [Puzzle: engine power (wire tiles)](tasks/020-puzzle-engine-wires.md) | T-014 | review |
| T-021 | [Puzzle: stabilizers (light-and-bell sequence)](tasks/021-puzzle-stabilizers-sequence.md) | T-014 | review |
| T-022 | [Puzzle: gift list (children and gifts)](tasks/022-puzzle-gift-list-matching.md) | T-014 | review |
| T-023 | [Puzzle: stealth cloak (mirrors and beam)](tasks/023-puzzle-stealth-mirrors.md) | T-014 | review |
| T-024 | [Puzzle: route map (one path through every house)](tasks/024-puzzle-route-path.md) | T-014 | review |
| T-025 | [Puzzle: naughty-or-nice filter (hidden rule)](tasks/025-puzzle-filter-hidden-rule.md) | T-014 | review |
| T-026 | [Puzzle: weather shield (battery distribution)](tasks/026-puzzle-weather-batteries.md) | T-014 | review |
| T-027 | [Puzzle: comms (4-symbol code)](tasks/027-puzzle-comms-code.md) | T-014 | review |
| T-028 | [Puzzle: navigation (command blocks)](tasks/028-puzzle-navigation-program.md) | T-014 | review |
| T-029 | [Reward feedback](tasks/029-reward-feedback.md) | T-010, T-013, T-014, T-015, T-018 | review |
| T-030 | [Finale and ending](tasks/030-finale-and-ending.md) | T-028, T-029, T-016 | review |
| T-031 | [Share button](tasks/031-share.md) | T-030 | review (owner removed the share button from the end screen, 2026-11-18) |
| T-032 | [Boot and loading](tasks/032-boot-and-loading.md) | T-010, T-018 | review |
| T-033 | [End-to-end full run](tasks/033-e2e-full-run.md) | T-009, T-012, T-017, T-020…T-028, T-030, T-031, T-032, T-007 | blocked (acceptance needs green CI, which needs T-009. Locally green: full run 1.6–2.6 min per project; whole suite ~12 min with 2 workers) |
| T-034 | [MVP playtest build](tasks/034-mvp-playtest-build.md) | T-033, T-002, T-009 | blocked (T-009: hosting and repo visibility are the owner's; playtest mode and guide are built) |

## Phase 2: Gameplay approval (gate before Meshy)

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-040 | [Playtest round (human)](tasks/040-playtest-round.md) | T-034 | todo |
| T-041 | [Puzzle and flow tuning](tasks/041-puzzle-tuning.md) | T-040 | todo |
| T-042 | [GATE: gameplay approval](tasks/042-gameplay-approval-gate.md) | T-041, T-008 | todo |

## Phase 3: Art (Meshy)

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-050 | [Art direction bible and Meshy setup](tasks/050-art-direction-and-meshy-setup.md) | T-042, T-008 | todo |
| T-051 | [Style consistency spike](tasks/051-style-spike.md) | T-050 | todo |
| T-052 | [Asset pipeline](tasks/052-asset-pipeline.md) | T-051, T-006 | todo |
| T-053 | [Characters: Mary, Santa, Pip](tasks/053-characters.md) | T-052 | todo |
| T-054 | [Nine reindeer](tasks/054-reindeer.md) | T-052 | todo |
| T-055 | [Forest environment](tasks/055-forest-environment.md) | T-052 | todo |
| T-056 | [Hangars: exteriors and interiors](tasks/056-hangars-exterior-and-interior.md) | T-052 | todo |
| T-057 | [Art integration, materials and lighting](tasks/057-art-integration-and-materials.md) | T-053, T-054, T-055, T-056 | todo |
| T-058 | [Hangar interior backdrops (pre-rendered)](tasks/058-hangar-interior-backdrops.md) | T-057 | todo |
| T-059 | [Puzzle pieces, UI art and typography](tasks/059-puzzle-and-ui-art.md) | T-057 | todo |
| T-060 | [Cold open and takeoff cutscene polish](tasks/060-cutscenes-polish.md) | T-057, T-053 | todo |
| T-061 | [Performance verification with final art](tasks/061-mobile-perf-with-art.md) | T-057, T-058, T-059, T-060 | todo |
| T-062 | [Game feel pass](tasks/062-game-feel-polish.md) | T-057, T-071 | todo |

## Phase 4: Final audio

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-070 | [Layered soundtrack](tasks/070-music.md) | T-018 | todo |
| T-071 | [Sound effects](tasks/071-sfx.md) | T-018 | todo |
| T-072 | [Audio integration and mix](tasks/072-audio-mix.md) | T-070, T-071 | todo |

Phase 4 needs only T-018, so it can start during the MVP. The music spike in T-070 is a good early check of the sound direction.

## Phase 5: Hardening and release

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-080 | [Accessibility pass](tasks/080-accessibility.md) | T-058, T-059, T-062 | todo |
| T-081 | [Robustness and failure modes](tasks/081-robustness.md) | T-033 | todo |
| T-082 | [Load and runtime performance](tasks/082-load-performance.md) | T-061, T-072 | todo |
| T-083 | [Cross-browser and device QA](tasks/083-device-qa.md) | T-080, T-081, T-082, T-085 | todo |
| T-084 | [Final text and Russian proofread](tasks/084-text-final-and-ru-proofread.md) | T-041, T-008 | todo |
| T-085 | [Privacy and security](tasks/085-privacy-and-security.md) | T-059, T-052 | todo |
| T-086 | [Public repo readiness](tasks/086-public-repo-readiness.md) | T-008, T-052 | todo |
| T-087 | [Release-candidate playtest (human)](tasks/087-release-candidate-playtest.md) | T-083, T-084 | todo |
| T-088 | [Release](tasks/088-release.md) | T-087, T-085, T-086, T-008 | todo |

## Open questions for the owner

| Question | Where it is decided |
|---|---|
| Outside contributions: "issues only, no pull requests", or a contributor agreement? | T-086 |
| Spec risk 3 says to test AI asset consistency first, but you chose Meshy only after gameplay approval. The style spike (T-051) waits for the gate unless you pull it earlier. | T-051 |
| Can players re-enter solved stations? Should a finished player see the cold open again? Should the takeoff cutscene be skippable? Should the ending offer "start over"? | T-042 |
| Keyboard play for puzzles goes beyond the spec, which says mouse for puzzles. I recommend it for accessibility. | T-080 |
| Who can see the MVP before the name check: private repo, public repo, or wait for T-008? | T-009 |
| Animation style scope: by default, character and prop poses step at 8–12 FPS, while Mary's ground movement, the camera and the UI stay smooth. Should anything else step too? | T-011, T-042 |
