# T-089 E2E joystick walk under load

Phase: 5 · Depends on: T-033 · Spec: "Platform and tech"

## Goal
The full-run e2e test passes on mobile-landscape whether it runs alone or beside other tests.

## Found (2026-11-19, T-053 end-of-batch run)
- `tests/e2e/full-run.spec.ts:62` on `mobile-landscape` fails when the suite runs on 2 workers and passes 2 of 2 when run alone (152 s and 258 s; timeout 420 s). It also failed in the run before T-053, so the new character models are not the cause.
- Errors seen: `joystickTo timed out at {"x":-9.98,"z":1.55} heading for {"x":-13,"z":4.4}` (knob held down, Mary not moving) and `no walkable route to …` (Mary's position falls in a cell `findPath` in `tests/e2e/helpers/walk.ts` treats as blocked).
- Cause not confirmed. Candidates: the helper's walk grid disagrees with the game's circle-vs-box colliders, or long frames under load overshoot into a collider corner.

## Do
- Reproduce under load (2 workers or CPU throttling) and log Mary's position, the collider she touches and the helper's path each step.
- Fix the real cause in the game or in the helper. No retries, longer timeouts or skips to hide it.

## Deferred here (owner, 2026-11-20: "skip all e2e tests till the last task 089")
No e2e has run since T-052. The first full run happens in this task. Bring in:
- **Art and cutscene timing (T-053 to T-060):**
  - `cold-open.spec.ts`: walking unlocks 2.6 s after the chat closes.
  - `full-run.spec.ts`: walking about 8–11 s after the buzz, against its 30 s timeout (ADR 0016).
- **T-062 timing (ADR 0018):**
  - The puzzle board settles in up to 180 ms after opening.
  - A fading copy of a closed puzzle holds its text for 180 ms; `getByText` would match it.
  - The unread badge is re-created on each count, with the same test id.
- **T-071:** the in-game sound hooks have never run live. Check that there are no missing-sound warnings (T-071 acceptance).
- **T-080 (ADR 0019):**
  - Run axe-core (`@axe-core/playwright`), with zero serious or critical issues, on the forest HUD, the phone thread, each puzzle overlay and the ending card (T-080 box 1).
  - A full run using the keyboard only for the puzzles (T-080 box 2).
  - Things the specs may notice:
    - each goal sentence appears twice (the bubble and the dialog description);
    - the reset prompt focuses Cancel;
    - opening the chat moves focus onto the thread;
    - Esc leaves the approve card;
    - new test ids `puzzle-keys` and `phone-announce`.
- **T-091 intro card (ADR 0021):** every page load now shows Snowall's "I'm not Santa" card. The story waits for its click: the cold-open chat and buzz, `chat.start()` (so chat replies to dispatched events), a resumed finale or takeoff, and walking. Press it with a real click on `intro-start` (the real gesture unlocks audio), or with `window.__game.startIntro()`. Then wait for `window.__game.introPhase() === 'done'`: a 1.0 s beat plus the forest being ready. Do this **before** dispatching `coldOpenDone` or any other event. The specs to update:
  - `helpers/game.ts`: `startExploring` and `reloadGame` press the card after each `goto` or `reload`. That covers `desktop-input`, `edge-arrows`, `puzzle-shell`, `puzzles`, `reward`, `share`, `phone` (tests 1–2) and `mobile/touch`.
  - `cold-open.spec.ts`: before the click, flow `coldOpen`, input off, no `phone-thread` and no delivered lines. Click, then measure the 30 s from the click. After a reload: the card again, then `explore` with no cold open. The second test reloads twice, so it presses twice.
  - `full-run.spec.ts`: press after the first `goto` and after each reload (3 loads). Count the 30 s to walking from the click.
  - `audio.spec.ts`: changes meaning. Before the click: `audioState()` is `none`, `intro` is visible and `sound-hint` is **not** shown. `page.mouse.click(200, 200)` now lands on the card's backdrop and no longer unlocks, because window gestures only resume a context that exists. Click `intro-start` instead; then `running` and no `sound-hint`. In the mute test, the saved mute stays `true` after the click.
  - `boot.spec.ts`: `#boot` is removed when the card mounts, before the forest is ready, so `expect(#boot).toBeVisible()` after `goto` can fail. Decide what "time to playable" measures (ADR 0021, question 6). The no-WebGL test is unchanged.
  - `enter-station.spec.ts` (3 loads), `hook.spec.ts` (2 loads), `phone.spec.ts` tests 3 and 4 and `finale.spec.ts` (its direct reload, then `ending-reopen`; the start-over reload only reads the flow, which is `coldOpen` behind the card): they `goto` or `reload` and dispatch directly, so each needs the press.
  - Expected to pass unchanged, to confirm: `smoke.spec.ts`, `i18n.spec.ts` and `subpath.spec.ts` (canvas, `lang` and title only).
  - Prefer the real click. `startIntro()` creates the `AudioContext` without a user gesture. Chromium logged nothing for it here, but another engine may log an autoplay warning, and `fixtures.ts` fails on any warning not in the allowlist.
  - Before the press, `state().delivered` holds only the saved lines: the chat's reconcile runs on the press.
  - New checks to consider: Tab cycles `intro-start` → `lang-select` → `mute-button`; Esc keeps the card; Space and Enter press it; with reduced motion there are no animations; and axe-core on the card (T-080 box 1).

- **T-092 takeoff v2 (ADR 0022):**
  - `finale.spec.ts`: the cutscene must still end in `ended` and the ending card at about 15 s (it measured 15.006–15.017 s on the wall clock here). The reindeer nameplates are hidden while it runs, but their test ids stay in the DOM.
  - `START` moved from (−16, −8.5) to (−20, −8):
    - `full-run.spec.ts` checks Mary at `START` after a reload. It imports `START`, so it should follow.
    - `edge-arrows.spec.ts` teleports to (−16, −8.5) itself. That is still free ground, because the sleigh's collider is unchanged, so it should be unaffected. Confirm it.
    - The walk helper's routes from the start (`helpers/walk.ts`). The layout unit test still finds every door reachable on its wider grid.
  - The cold-open close-up and the return path aim at the new start (unit-tested). Re-check the cold-open timing in `cold-open.spec.ts`.
  - A takeoff resumed after a reload: check that Mary stands at `START`, clear of the trotting reindeer (inferred from `player.ts`, not observed).

## Acceptance
- [x] `pnpm e2e` on 2 workers passes the mobile-landscape full run 3 times in a row. 2026-12-01, after the whole suite: `pnpm e2e full-run.spec.ts --project=mobile-landscape --project=chromium --workers=2 --repeat-each=3`, 6 of 6 passed in 10.3 min. Mobile: 217, 206 and 209 s, each beside another full run on the second worker. Chromium: 181–184 s.
- [x] The whole suite passes, including the deferred items above. 2026-12-01: `pnpm e2e --workers=2`: 142 passed, 0 failed, 2 skipped (the two existing conditional skips: Fast 4G throttling is Chromium-only, the desktop-input test is desktop-only), 25.9 min.

## Report (2026-12-01)

**Cause of the original failure (reproduced, then fixed in the helper).** Mary was never stuck in the game. The walk helper steered from Node, one CDP round trip at a time. Measured on `mobile-landscape` with no second worker: 7–8 frames and about 1.4 s between two looks at Mary (frames about 175 ms on SwiftShader; under load, in-page traces showed 330–580 ms between frames, and the game caps one frame's movement at 0.25 s). At up to 5 m/s she moved 3–5.6 m between looks, so she crossed the 0.8 m arrival circle and orbited the door (logged in the browser, "touching: none"). Pressing into a box until the timeout was seen only in the Node simulation of the old helper (2 of 386 legs at that latency), not in a browser trace. Two more helper bugs:
- `findPath` started from Mary's own grid cell. The helper's grid is 0.2 m wider than Mary, so in Node about 10 % of the legal places within 0.2 m of a collider or the clearing's edge gave "no walkable route". Reproduced in Node only; it explains the reported error.
- `settleNear` never passed its depth on, so it retried without end.

**Fixes.**
- `src/world/pathfind.ts`: `findPath` starts from the nearest open cell (it is used only by the e2e helper; the takeoff planner has its own start). Unit test `src/world/pathfind.test.ts`: a route from every legal spot flush against every collider, and no route point in a blocked cell.
- `tests/e2e/helpers/steer.ts` and `walk.ts`: the steering runs inside the page, once per frame, right after the game moves Mary. The input goes into the game's own listeners: key events on the window, or touch pointer events on the joystick. On the route she walks at full speed. Within 2.5 m of the door she stops, then takes 0.1 s pushes and waits to stand still after each, so neither a 0.25 s frame nor a 16 ms frame carries her past. She has arrived when she stands still within 0.8 m (the door's trigger radius is 2.2 m). If she makes no progress, the route is planned again from where she is. Failures report her position, the collider she touches, the route and the last frames. `settleNear` is removed. Proved in a Node simulation over every full-run leg (2,400 legs, keys and joystick, 16 ms and 100–550 ms frames, no failure), then in the browser.
- **Walking keys are now untrusted events** dispatched in the page. Trusted key presses stay covered by `cold-open.spec` and `phone.spec` (real `KeyD`) and by every puzzle and door key (`page.keyboard`).

**Other real causes found by the runs.** Two were in the game; the rest were in the specs.
- **Game, axe:** the chat's members line was 4.40:1 (now 5.15:1). The thread's scrollable list had no Tab stop (now `tabindex=0`). See ADR 0019, dated line.
- **Spec, WebKit:** `enterStation` teleported between two doors and pressed Enter while the old door's button was still up. The game rightly refused the stale door. It now lets two frames run first.
- **Spec, reward:** the forest stops drawing under a puzzle. Models that streamed in just before a puzzle opened compiled their shaders on the first frame after it closed: 14 programs, 3.4–4.6 s on SwiftShader with a busy second worker, past the spec's 5 s close. `reward.spec` waited until no shader had linked for 3 s before entering. The 5 s bound is unchanged.
  - **2026-12-01 (owner):** that wait and its helpers are gone. Every shader now compiles during loading, behind the intro card (`src/world/ShaderWarmup.tsx`, ADR 0027). `reward.spec` and `full-run.spec` fail if any program links after the forest is ready (`watchAfterReady`, `afterReady` in `helpers/game.ts`).
- **Spec, mobile:** the intro click is the first tap, so Android Chrome goes fullscreen (T-012). Headless Chromium cannot resize a fullscreen window, so the rotate test leaves fullscreen first. The viewport is unchanged by fullscreen (checked at 640 × 360).
- **Spec, T-062:** `dragTo`, `solveRoute` and the touch double tap read boxes only after the HUD's one-off animations end (`animationsDone`).

**Spec changes for the deferred list.**
- Intro card: `pressIntro` (a real click on `intro-start`, then `introPhase() === 'done'`) in `startExploring`, `reloadGame` and every direct `goto` or `reload` (`hook`, `enter-station`, `phone` tests 3–4, `finale`, `cold-open`, `full-run`, `audio`).
- `cold-open`: before the click, the flow is `coldOpen`, input is off, there is no thread and nothing is delivered. The 30 s counts from the click. After a reload: the card again, then `explore`.
- `audio`: before the click the context is `none`, there is no sound hint, and a backdrop click does not unlock. The mute test presses the card.
- `boot`: what it measures is decided (ADR 0021, dated line).
- `finale`: unchanged timing (14.7–15.1 s). New test: a takeoff resumed after a reload waits for the click, with Mary at `START`.
- `full-run`: the audio context is running after the click (T-071: every sound hook plays live, and any console warning fails the run).
- New `a11y.spec.ts` (axe) and `full-run-keyboard.spec.ts` (keyboard only, desktop projects; ADR 0019's keys; the intro is pressed with Enter, approve is reached with Tab). Solvers take a press function: click by default, or the keyboard cursor and Enter (`helpers/keys.ts` plans arrow presses with the game's own `nextInDirection`).
- `reward`: the old `mouse.click(5, 5)` unlock is removed.
- Unchanged and passing: `smoke`, `i18n`, `subpath`, `edge-arrows` (the old (−16, −8.5) teleport is still free ground: `overlapsAny` with the current colliders is false).

**Measured (final suite).**
- Fast 4G: the card at 2.0–2.6 s, the forest ready at 2.2–2.7 s (budget 10 s).
- Walking after the intro click: 11.1 s (WebKit) to 16.8 s (Chromium, with the forest still loading behind the card).
- Takeoff: 14.7–15.0 s.
- Full runs: 188 s (Chromium), 119 s (WebKit), 204 s (mobile-landscape), 118 s (iOS emulation). Keyboard-only: 165 s (Chromium), 106 s (WebKit).

**Suite time.** 25.9 min on 2 workers locally, against the 12–15 min expected. The axe spec (4 tests × 3 projects) and the keyboard-only full run (2 desktop projects, about 2–3 min each) were added. CI's "< 5 min" (T-033) is far off.

**Flakiness evidence.** The final code passed the whole suite once (142/142 run) and the mobile full run 3 of 3. Earlier suite runs each surfaced a new load-timing failure (WebKit's stale door, the reward close, 60 fps pushes in WebKit), each fixed at its cause. One run was void because the Mac slept. In the 3× run the third mobile run had no neighbour for its last ~40 s.

**Remaining risk.**
- (Superseded 2026-12-01 by the shader warm-up, ADR 0027: no program links after the forest is ready, so neither item below applies.) The paused-forest shader stall is handled only in `reward.spec`. `puzzles.spec` has the same shape (teleport soon after load, solve, 5 s close bound). It passed in every valid run, but only because it reaches its puzzle 1–2 s after the last shader link.
- 3 s with no link is a heuristic, not proof that compiling is finished: one validation close took 3.1 s against the usual 2.0 s.

**Not done.** T-091's optional checks (Tab cycle `intro-start` → `lang-select` → `mute-button`, Esc keeps the card, Space presses it, no animations with reduced motion; only Enter is exercised, in the keyboard run). T-092's "nameplates hidden in the takeoff, test ids stay" is not asserted.

**Open for the owner.**
1. `boot.spec`'s "time to playable" = the forest ready behind the card (ADR 0021).
   - **Answered 2026-12-01:** accepted, then redefined once the shader warm-up made the forest ready later: time to playable is the intro card clickable (≤ 10 s), and the forest ready is logged and held to ≤ 30 s (ADR 0021, ADR 0027).
2. Shader compiles at swap-in: 14 programs and a multi-second main-thread stall on SwiftShader under load. On real GPUs it is unmeasured (T-061/T-083). Precompiling as models load (`compileAsync`) is a possible fix, not made here.
   - **Answered 2026-12-01:** precompile during loading, behind the intro card; kept by the owner at its cost (ADR 0027).
3. Suite time against T-033's CI target.
   - **Answered 2026-12-01:** CI runs the quick checks on every push and the full e2e on demand (ADR 0027).
4. The Mac slept twice in one suite run (`pmset`: sleep after 1 min idle). The final runs ran under `caffeinate -is`.
5. Two conditional `test.skip` calls were already in the specs (Chromium-only throttling in `boot.spec`, desktop-only `desktop-input.spec`). They were left as found; moving them to `testMatch`/`testIgnore` in the config is a small change if wanted. `retries: 1` under CI was left as found.
6. Keep the steering simulation (Node, in the scratchpad only) as a unit test of `steer.ts`?

Decisions: ADR 0027.
