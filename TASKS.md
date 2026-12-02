# Hotfix for Christmas: task index

Brief: [SPEC.md](SPEC.md). Each task lives in [`tasks/`](tasks/). This file is the index and the status board.

Decided 2026-11-18:
- **"AA-level"** means a polish and quality bar within the spec's scope. It does not add content: the spec's out-of-scope list still holds.
- **The MVP uses placeholder visuals only.** Meshy and all final art start after the gameplay-approval gate (T-042).
- **Tasks are written for AI agents** (Claude Code). Owner-only steps are marked "(human)" or "owner decides".
- **Rights:** no open-source licence. All rights reserved: free to play, source public to read, not free to copy (T-008).
- **Meshy:** private-licence plan, so the owner owns the generated assets.
- **Music and SFX:** composed by Claude as code and synthesized in the browser. No audio files and no third-party audio tool.
- **R*ph** is replaced by **Nova**, the redacted reindeer: Snowall blanked her name as "sensitive data", and solving navigation reveals it. She navigates by star-tipped antlers.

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
| T-009 | [GitHub repo and MVP visibility (human)](tasks/009-github-repo-and-visibility.md) | T-001, T-002 | todo (owner: public repo, ADR 0028; owner creates it and pushes) |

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
| T-033 | [End-to-end full run](tasks/033-e2e-full-run.md) | T-009, T-012, T-017, T-020…T-028, T-030, T-031, T-032, T-007 | blocked (local suite green, 2026-12-01 in T-089: `pnpm e2e` on 2 workers, 142 passed, 2 skipped (existing conditional), 25.9 min; full runs 2.0–3.4 min per project. CI waits for the remote, T-009. With the T-089 shader warm-up the suite is untimed, ADR 0027. Owner, 2026-12-01, ADR 0027: CI runs the quick checks on every push and pull request, and the full e2e on demand (`workflow_dispatch`, 45 min timeout)) |
| T-034 | [MVP playtest build](tasks/034-mvp-playtest-build.md) | T-033, T-002, T-009 | blocked (T-009: hosting and repo visibility are the owner's; playtest mode and guide are built) |

## Phase 2: Gameplay approval (gate before Meshy)

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-040 | [Playtest round (human)](tasks/040-playtest-round.md) | T-034 | todo |
| T-041 | [Puzzle and flow tuning](tasks/041-puzzle-tuning.md) | T-040 | todo |
| T-042 | [GATE: gameplay approval](tasks/042-gameplay-approval-gate.md) | T-041, T-008 | review (owner approved the grey-box 2026-11-18, ADR 0005; open questions and T-008 still open) |

## Phase 3: Art (Meshy)

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-050 | [Art direction bible and Meshy setup](tasks/050-art-direction-and-meshy-setup.md) | T-042, T-008 | review (bible `docs/art/bible.md`; Meshy auth OK; spike budget approved; owner still to review the bible and add reference clips; T-008 open) |
| T-051 | [Style consistency spike](tasks/051-style-spike.md) | T-050 | review (owner approved the look 2026-11-18; findings `docs/art/spike.md`, ADR 0006) |
| T-052 | [Asset pipeline](tasks/052-asset-pipeline.md) | T-051, T-006 | review (`pnpm assets`, `tools/assets/`; ADR 0008; JS budget 420 KB, `docs/budgets.md`; cut caps moved to T-053; open: clip retargeting onto the split rig) |
| T-053 | [Characters: Mary, Santa, Pip](tasks/053-characters.md) | T-052 | review (Santa and Pip shipped, cut caps, pose data in `src/world/poses/`, placeholders replaced; ADR 0009; stills `docs/art/t053/`; owner approved all three looks and Mary's 9,732 triangles, 2026-11-19; shoulder shards moved to T-057) |
| T-054 | [Nine reindeer](tasks/054-reindeer.md) | T-052 | review (one shared model, no accessories, 2.0 m, code harness ring; look approved: owner 2026-11-19; Nova waits for T-008. Done, no paid calls: piece rig on hand-placed hinges, 6,844 triangles (1,156 under 8k), idle, locked, hop and trot pose data (trot advanced by distance, not speed-matched mid-path: the cutscene sets the speed), the eight non-Nova reindeer in game; ADR 0010, stills `docs/art/t054/`) |
| T-055 | [Forest environment](tasks/055-forest-environment.md) | T-052 | review, look approved by the owner 2026-11-19 (owner approved 81 credits, 2026-11-19: cabin, sleigh, Snowall pole with screen and camera; the approved pine reused, drifts, ground and paths in code. Done, no paid calls: clean-up steps in `pnpm assets` (pole trimmed, cabin windows cut and lined), lit empty office and i18n sign, pole face on its screen, pine tint and shape variants with a far LOD, painted ground, drifts; 100–120 draw calls, 412k–537k triangles; ADR 0011, stills `docs/art/t055/`. Owner decisions: stabilizers pole moved to (−3, −4.5), sleigh and harness rows turned to −π/4 to line up with the take-off, side panels kept, Santa inside later (T-057)) |
| T-056 | [Hangars: exteriors and interiors](tasks/056-hangars-exterior-and-interior.md) | T-052 | review, look approved by the owner 2026-11-19 (owner approved 216 credits, 2026-11-19; spent 126; interiors deferred to T-058; beacon keeps the red light. Done, no paid calls: shell instanced and fitted to the collider (5.0 × 6.0 m), casting its shadow from a stand-in; six props through `pnpm assets` with tested clean-ups (dish plate and scroll arm cut, globe stand and dish mound tinted, dome split into glass and gold lip, beacon lamp split off and glowing); pipes, cloth with a stepped shimmer, hatch, dome drum and plaque in code; plaque one sign that turns half round, now above the door; globe and control box on the ground with two new colliders; 73–89 draw calls, 534k–644k triangles; ADR 0012, stills `docs/art/t056/`) |
| T-057 | [Art integration, materials and lighting](tasks/057-art-integration-and-materials.md) | T-053, T-054, T-055, T-056 | review, look approved by the owner 2026-11-20 (no post library, owner 2026-11-20: ACES, warm sun and cool sky fill, soft PCF shadows, one shared clay shader edit (wrap, soft rim, grade), glow halos on the beacon and cabin windows; adaptive quality's last step is now "soft effects off"; hangar labels removed; Santa inside at his window, lamplit, cut at the sill, cutscene unchanged; plaques 15 % larger with a dark solved face (greyscale check); shell bands and door rims tinted gold, arches and cabin roof cream, tested; softer path rim, silver cloth, rounder harness; rig leftovers fixed (exact arm and collar cuts, Pip's cuff); scroll writing and far pines not fixed; 70–89 draw calls, 517k–637k triangles, JS 413.3 KB; ADR 0013, stills `docs/art/t057/`; e2e not run, none touched) |
| T-058 | [Hangar interior backdrops (pre-rendered)](tasks/058-hangar-interior-backdrops.md) | T-057 | review, approved by the owner 2026-11-20 (owner's nine images, Hydrogen / Nano Banana 2, provenance `docs/art/t058/backdrops.provenance.json`, licence to confirm in T-008. Done: `pnpm backdrops` encodes AVIF q60 and WebP q78 at 1280w and 2560w, deterministic; AVIF 1280w 29.7–46.8 KB (≤ 300); checked by `pnpm check-assets`; `<picture>` in the puzzle shell, blurred and vignetted, gradient fallback, sub-path URLs; title contrast ≥ 5.65:1; reset/close focus ring ink-framed; JS 414.4 KB; ADR 0014, stills `docs/art/t058/`. Open: commit or ignore the raw JPEGs in `references/`; e2e not run) |
| T-059 | [Puzzle pieces, UI art and typography](tasks/059-puzzle-and-ui-art.md) | T-057 | review, look approved by the owner 2026-11-20 (Mary avatar, fragment icon and weight 800 kept; OG image redone title-only and language-neutral; manifest fullscreen landscape; absolute `og:image` URL open for deploy; owner decisions 2026-11-20: clay in code, Nunito, messenger skin. Done: `pnpm sprites` renders 62 clay sprites from the MVP's own SVG glyphs (height fields lit by the world's clay shader), plus avatars from the Santa, Pip and Mary GLBs and the app icons, in headless Chromium; WebP, 210 KB, byte-identical reruns, manifest and `pnpm check-assets`; wires, symbols, arrows and state marks stay crisp vector on the clay; every test id, label and interaction unchanged; Nunito 400/700/800 Latin + Cyrillic self-hosted, 72.8 KB, OFL; HUD icons SVG; favicon, app icons, OG image from the share render (`pnpm og`); RU checked at 1280×720 and 844×390, no overflow; no third-party requests (dev and built sub-path); JS 417.5 KB; ADR 0015 accepted, stills `docs/art/t059/`; e2e not run, none touched) |
| T-060 | [Cold open and takeoff cutscene polish](tasks/060-cutscenes-polish.md) | T-057, T-053 | review, approved by the owner 2026-11-20 (cut at 3.5 s, tree lane and later walk unlock approved; flight shortened to end over the forest; Nova on the shared reindeer model with a yellow forehead lamp, star tips and blur kept, owner's choice while T-008 is open. Done: camera paths as typed keyframes with cuts, `src/world/cameraPath.ts`, unit-tested (times, 15 s total, cuts on stepped frames, lead and sleigh within ±0.8 of the frame at 16:9 and 844×390 by real projection, with and without reduced motion); cold open: close-up on Mary, her buzz reaction (`MARY_BUZZ`), swing to Santa knocking and back, 12.8–14.9 s to walking on SwiftShader; takeoff: Santa out of the door, cut to the sleigh, reindeer into harness, lift-off followed over the trees, 17 ring trees skipped as a lane, one-draw-call snow and sparkles (off with reduced motion and soft effects off), takeoff-only music parts swell in, 14.999–15.047 s; reduced motion cuts between still shots; takeoff ≤ 72 draw calls, ≤ 524k triangles; worst play spot 644,062 triangles (Nova's shadow from a grey-box stand-in); JS 419.6 KB; ADR 0016 accepted, ADR 0010 updated, stills `docs/art/t060/`; unconfirmed on phones; e2e not run, flow and test ids unchanged)
| T-061 | [Performance verification with final art](tasks/061-mobile-perf-with-art.md) | T-057, T-058, T-059, T-060 | todo |
| T-062 | [Game feel pass](tasks/062-game-feel-polish.md) | T-057, T-071 | review, approved by the owner 2026-11-20 (CSS micro-animations: button hover and press, overlay and card open pops, a fading copy on puzzle close (test ids go at once), piece snap, success pop, unread-badge pop; buzz wiggle kept; plaque flip gets an overshoot pose; camera look-ahead 2 m at full speed with eased stops, off in shots and reduced motion; snowfall in play and puffs at the footfalls in the takeoff's one `Points` draw; footprints as one instanced ring of 24; warm glow over each solved hangar's door in the halos' mesh, snapping on as the plaque's check lands; haptics on puzzle actions, misses and solves, silenced by mute; checklist in ADR 0018 (proposed, 7 owner questions); (0, 4.5): 93 draw calls and 644,808 triangles all solved (was 91 / 644,742); JS +1,313 B (422.6 KB); stills `docs/art/t062/`; unconfirmed on phones; e2e not run, timing notes for T-089 in ADR 0018) |
| T-090 | [Forest layout from the reference, and raised snow](tasks/090-forest-layout-from-reference.md) | T-055, T-056, T-057, T-060, T-062 | review, approved by the owner 2026-11-20 (owner's request 2026-11-20. Done: hangars moved to `references/world.jpeg` and turned 8–38° (`StationDef.rot`), door, zone, reindeer, ground props, plaque, door screen, halos and shadow stand-ins turn with them; paths reshaped (ring round the route island, west spine, south lane, east lane, office path); poles and two drift clusters moved; reindeer trot routed round the hangars, tree lane 16 trees; raised snow 0.18 m with a 0.5 m smoothstep shoulder (`groundHeight`, `src/world/terrain.ts`), one 1,239-triangle ground mesh with a soft contact shade; set pieces on the snow, characters, footprints, puffs and poles follow the ground, camera eases with it; longest walk 6.1 s; new tests (pockets incl. the clearing edge, e2e helper grid, plaque framing, trots, ground); ADR 0020 proposed, ADRs 0011/0012/0016 dated lines, `docs/budgets.md`; stills `docs/art/layout-2026-11-20/`; unconfirmed on phones; e2e not run, re-check list for T-089 in ADR 0020). 2026-11-29 (owner): one pole left, at (8.2, 3.6); its camera turns to follow Mary (split off in `pnpm assets`, steps on the 12 FPS clock at 120°/s, +2 draw calls; ADRs 0011/0020 dated lines, stills `docs/art/snowall-camera/`; e2e not run) |
| T-091 | [Intro start screen: Snowall's "I'm not Santa" check](tasks/091-intro-start-screen.md) | T-017, T-019, T-059, T-080 | review, approved by the owner 2026-12-01 (owner's request 2026-12-01, "Snowall CAPTCHA" picked. Done: a card on every page load over the dimmed forest (snow backdrop while it loads; it replaces the inline loader); its click unlocks audio and starts the music, the box ticks in three steps with the `toggle` effect, "Access granted. Probably." holds 1.0 s (longer until the forest is ready), then the cold open plays with music, or a returning player goes straight to play; nothing in the story starts before the click (cold-open chat and buzz, finale chat or takeoff resume, walking); window gestures only resume audio now, so the corner controls on the card stay silent; same card for returning players; dialog, focus trap, Enter/Space, live granted line, reduced motion, contrast ≥ 5.23:1; `intro-start` test id, `startIntro()`/`introPhase()` dev and e2e hook; walking 11.7 s after the click on SwiftShader; JS +1,378 B (431.2 KB); ADR 0021 proposed, 6 owner questions; stills `docs/art/intro/`; not heard by ear; e2e not run, specs to update listed in T-089) |
| T-092 | [Takeoff v2: sleigh turned 180°, pathed walks, flight right, close-up on Santa](tasks/092-takeoff-v2.md) | T-060, T-090 | review, approved by the owner 2026-12-01 (owner's request 2026-12-01. Done: `SLEIGH.rot` 3π/4, so the team stands ahead of the runner curls in the clearing (no slot adjustment; `START` moved to (−20, −8), off the rows, accepted); reindeer and Santa walks planned on the walk grid (reindeer 1.0 m from the set and the other spots, 1.0 m apart; Santa 0.5 m, 1.5 m from reindeer), pulled taut, with a wait for Cupid and a 0.5 s turn in the slot (accepted); Santa boards from the far side (accepted); the team swings round to +x over the north row of hangars, climbs 15 m and ends over the north tree ring, the camera 6 m from Santa with only forest below him (owner, 2026-12-01; tested: no building in the final frame); a soft drop shadow in the air (1 draw call, off with the soft effects; hardly visible in the final frame); reduced motion ends on a still close-up; tree lane 1 tree; nameplates hidden in the takeoff; 15.006–15.017 s on the wall clock; 2026-12-01 (owner): harness rows 2.3 m apart (`HARNESS_ROW`), the lead 12.2 m ahead, the flight and the reduced-motion stills retuned; at most 96 draw calls and 639,755 triangles (reduced motion, 1280 × 720), 90 and 598,477 at 844 × 390, 86 and 561,915 otherwise; 15.006 s after the change; walks planned at import, about 65–86 ms in Node, not timed in a browser; JS 432.9 KB; ADR 0022 accepted; stills `docs/art/takeoff-v2/`; e2e not run, re-checks in T-089) |
| T-093 | [Dusk lighting: a cosy winter sunset](tasks/093-dusk-lighting.md) | T-057, T-062, T-092 | review, approved by the owner 2026-12-01 (owner's request 2026-12-01; tan paths, the sleigh's real shadow and no fog kept; sprites stay on `STUDIO_LIGHTS` by default. Done: golden sun `#ffd690` at 2.4, lowered to 35° on the same azimuth, so the shadows are twice as long and the tree shadow sectors are unchanged; blue-violet sky fill `#9aa6dc` / `#e8c7b0` at 1.0; dusk background; ACES at 1.2, grade and shadow settings unchanged; brighter beacon, window (wider), door and Nova halos, Santa's lamplight 0.4, warm-gold sparkles; sprite capture kept on the daylight `STUDIO_LIGHTS`; plaques still separate in greyscale; budgets unchanged (route door 94 / 621,941, reduced-motion takeoff 96 / 637,159); JS 433.1 KB; stills `docs/art/dusk/`; ADR 0023 accepted; the flight-shadow disc now lies on the ground past the outer crowns (`crownsOuter`, unit test); no e2e run) |
| T-094 | [Texture edge padding for the Meshy models](tasks/094-texture-edge-padding.md) | T-052, T-055, T-056 | review (owner's request 2026-12-01: "the textures on meshy models looks like cracked"; Done: `pnpm assets` fills every atlas's empty texels (by UV coverage, not colour) ring by ring from the islands' edges before the resize and KTX2, so no black reaches a seam at any mip; covered texels byte for byte; geometry identical on all 17 GLBs; 15 textures changed, GLBs 2,523.5 → 2,415.3 KB, GPU unchanged; sizes and ETC1S kept; stills `docs/art/texture-padding/`; ADR 0024 proposed, 3 owner questions; faint lines between differently painted islands remain; e2e not run) |
| T-095 | [Mary's doll animation](tasks/095-mary-doll-animation.md) | T-053, T-057, T-060, T-062 | review, approved by the owner 2026-12-01 (owner's request 2026-12-01: small doll movements. Done: rig already had every joint; level `hemY` 0.55 hip cut under the hoodie stops the hem tearing off with the thighs (only `mary.glb` changed, 9,820 → 9,712 triangles); calm right hand above the satchel, left arm hangs; walk hips +15/−20°, knees ≤ 5°, arms ±18° with elbows at rest, contact keys and cadence unchanged, passing keys 1 cm off the snow so no foot is planted on two keys (3.5 cm bob), but at 5 m/s the short stride glides about 0.5 m per step; phone and buzz end with one hand up; head never tips back; owner limits unit-tested; stills `docs/art/mary-anim/`; ADR 0025 proposed, 2 owner questions; e2e not run) |
| T-096 | [Character tear audit](tasks/096-character-tear-audit.md) | T-053, T-054, T-057, T-095 | review, approved by the owner 2026-12-01 (owner's request 2026-12-01: "recheck characters for torns". Done: every key of every clip on magenta from 12 views, joint close-ups, game-camera frames at 28–6 m, a detector for back faces, exposed caps and gaps (catches the three known tears); one tear fixed: Pip's tunic sides rode his arms as wings (jump, worry, walk; seen at the 17.4 m door shot), `armRadius: 0.1` keeps them on his torso, only `pip.glb` changed (9,046 → 9,069 triangles); guards on the shipped GLBs (arm reach, hem, every cut's widest opening in every key, the reindeer's open piece ends) and a check that every pose the game shows is audited; leftovers none visible at the play camera (Mary's hood rim and left hand at the satchel, Santa's armpit and coat-hem wedges, Pip's neck slit, two Meshy open edges on the reindeer); images `docs/art/tear-audit/`; ADR 0026 proposed, 3 owner questions; Pip's avatar not recaptured; e2e not run) |

## Phase 4: Final audio

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-070 | [Layered soundtrack](tasks/070-music.md) | T-018 | skipped (owner, 2026-11-20: "T-070 ok no need"; the current score stays) |
| T-071 | [Sound effects](tasks/071-sfx.md) | T-018 | review, approved by the owner 2026-11-20 after listening on `?debug=sfx` (Done: 39 effects as sfxr-style parameter patches (wave, slide, envelope, lowpass) rendered in plain maths and played as cached buffers on the sfx bus; every list item wired, including footsteps on Mary's contact keys, overlay open/close, enter and door, per-puzzle actions, takeoff at lift-off; `SfxId` derives from the patch table and a unit test fails on any hook without a patch, any patch without a hook, or a cast; levels matched to three tiers by a loudness proxy (all within 0.4 dB), peaks under 0.37, ≤ 1.2% energy above 6 kHz, tails ≤ 0.65 s except four stingers; Dancer's bells C5 E5 G5 C6, visuals unchanged; mute applies; dev-only `?debug=sfx` page; JS 421.3 KB; ADR 0017 proposed; not judged by ear; e2e not run, no test id or flow changed; 2026-12-01, T-089: e2e box ticked, full runs with the audio context running and no console warnings) |
| T-072 | [Audio integration and mix](tasks/072-audio-mix.md) | T-070, T-071 | skipped (owner, 2026-11-20: "T-072 audio is fine") |

Phase 4 needs only T-018, so it can start during the MVP. The music spike in T-070 is a good early check of the sound direction.

## Phase 5: Hardening and release

| ID | Task | Depends on | Status |
|---|---|---|---|
| T-080 | [Accessibility pass](tasks/080-accessibility.md) | T-058, T-059, T-062 | review, approved by the owner 2026-11-20 (keyboard play in all nine puzzles: focus is the cursor, arrows move it by screen position, Enter/Space click the piece so keys dispatch the pointer's actions, plus per-puzzle keys (1–4, Backspace, Delete, Shift+arrows); keys only inside an open puzzle; held Enter never repeats; one focus trap for puzzle, approve, ending and the forest's open chat (Tab includes phone and corner controls, Esc closes, focus returns to the opener); one ink-and-gold focus ring everywhere; held pieces dashed ink (gold was 1.8:1); keys hint per puzzle in en/ru once a key is used; dialog described by Pip's goal; polite live line for chat previews, quiet over puzzles; mute label fixed; success scrim .45→.6 (white now ≥ 6.05:1); step-number tabs; boards centred by auto margins so 200 % zoom can scroll to their tops; titles ≥ 6.48:1 worst pixel, hint ≥ 11.5:1; no colour-only state under protan/deutan/tritan/achromat emulation; nothing flashes; JS 422.6 → 425.3 KB; 38 new unit tests; stills `docs/art/t080/`; ADR 0019 proposed, 3 owner questions; both acceptance boxes moved to T-089 (axe and keyboard-only e2e) and ticked there 2026-12-01: axe zero serious or critical after two fixes (chat members line 5.15:1, thread list a Tab stop; ADR 0019 dated line), keyboard-only full run green in Chromium and WebKit) |
| T-081 | [Robustness and failure modes](tasks/081-robustness.md) | T-033 | todo |
| T-082 | [Load and runtime performance](tasks/082-load-performance.md) | T-061, T-072 | todo |
| T-083 | [Cross-browser and device QA](tasks/083-device-qa.md) | T-080, T-081, T-082, T-085 | todo |
| T-084 | [Final text and Russian proofread](tasks/084-text-final-and-ru-proofread.md) | T-041, T-008 | todo (after the soft launch, owner 2026-12-01) |
| T-085 | [Privacy and security](tasks/085-privacy-and-security.md) | T-059, T-052 | skipped for the soft launch (owner, 2026-12-01, ADR 0028) |
| T-086 | [Public repo readiness](tasks/086-public-repo-readiness.md) | T-008, T-052 | skipped for the soft launch (owner, 2026-12-01, ADR 0028) |
| T-087 | [Release-candidate playtest (human)](tasks/087-release-candidate-playtest.md) | T-083, T-084 | todo (on the live URL after the soft launch, owner 2026-12-01) |
| T-088 | [Release](tasks/088-release.md) | T-087, T-085, T-086, T-008 | todo |
| T-089 | [E2E joystick walk under load](tasks/089-e2e-walk-under-load.md) | T-033 | review, approved by the owner 2026-12-01 (2026-12-01. Cause: the walk helper steered over CDP round trips, about 1.4 s apart on software WebGL, so Mary orbited the door or ran into boxes. Steering now runs in the page once per frame (`helpers/steer.ts`), `findPath` starts from the nearest open cell (unit-tested), and the endless `settleNear` retry is gone. Every spec takes T-053…T-062, the T-071 hooks, T-091's intro card (a real click) and T-092; `boot.spec` measures the forest ready behind the card (ADR 0021 dated line). New axe spec (zero serious or critical after two game fixes, ADR 0019 dated line) and a keyboard-only full run. Spec races fixed: a stale door after a teleport, model shader compiles under a paused forest, fullscreen versus viewport resize. `pnpm e2e` on 2 workers: 142 passed, 2 skipped (existing), 25.9 min. Mobile full run 3 of 3 under load. `@axe-core/playwright` 4.14.0 added (ADR 0007 age rule). ADR 0027 accepted 2026-12-01: time to playable is the forest ready behind the intro card; shaders compile during loading (`src/world/ShaderWarmup.tsx`: 0 programs linked after ready in the full run and `reward.spec`, 29 throughout; forest ready went from 2.2–2.7 s to about 8–9 s on Fast 4G; the owner kept it and redefined time to playable as the intro card clickable (≤ 10 s, measured 3.9 s) with the forest ready held to ≤ 30 s (8.3 s), ADR 0021, ADR 0027); CI runs quick checks per push and e2e on demand, the two conditional skips and CI `retries: 1` stay, the steering simulation stays out of the repo) |

## Open questions for the owner

| Question | Where it is decided |
|---|---|
| Outside contributions: "issues only, no pull requests", or a contributor agreement? | T-086 |
| Spec risk 3 says to test AI asset consistency first, but you chose Meshy only after gameplay approval. The style spike (T-051) waits for the gate unless you pull it earlier. | T-051 |
| Can players re-enter solved stations? Should a finished player see the cold open again? Should the takeoff cutscene be skippable? Should the ending offer "start over"? | T-042 |
| ~~Keyboard play for puzzles goes beyond the spec, which says mouse for puzzles. I recommend it for accessibility.~~ Decided (owner, 2026-11-20): yes, add keyboard play to all nine puzzles. | T-080 |
| Who can see the MVP before the name check: private repo, public repo, or wait for T-008? | T-009 |
| Animation style scope: by default, character and prop poses step at 8–12 FPS, while Mary's ground movement, the camera and the UI stay smooth. Should anything else step too? | T-011, T-042 |
