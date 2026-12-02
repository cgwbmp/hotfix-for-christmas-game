# ADR 0027: e2e under software WebGL: per-frame walking, untrusted walking keys, waiting for shader compiles

Status: accepted (owner, 2026-12-01). Proposed in T-089; the owner's answers are under "Owner's answers" below. The owner kept the shader warm-up at its cost and redefined the time to playable ("Shader warm-up" below).

## Context

Headless browsers render the forest with software WebGL (SwiftShader): about 175 ms a frame on `mobile-landscape` alone, and 330–580 ms with a busy second worker. The e2e helpers were written for faster frames. Measurements and failures are in `tasks/089-e2e-walk-under-load.md`.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Walking | The walk helper's steering runs **inside the page, once per frame**, right after the game moves Mary (`tests/e2e/helpers/steer.ts`, a pure function, and `walk.ts`). It walks a planned route at full speed. Within 2.5 m of the door it stops, then takes 0.1 s pushes, waiting to stand still after each. It has arrived when standing still within 0.8 m. It plans again if she makes no progress. | Steering from Node over CDP saw Mary only every ~1.4 s, so she orbited the door. The pushes keep both a 0.25 s frame and a 16 ms frame from carrying her past. Proved in a Node simulation over every full-run leg (16 ms and 100–550 ms frames), then in the browser. |
| Walking input | **Untrusted events** dispatched in the page into the game's own listeners: key events on the window (WASD), and touch pointer events on the joystick (as before). | Trusted presses can't be sent per frame from Node. The game does not check `isTrusted`. Trusted walking keys stay covered by `cold-open.spec` and `phone.spec`, and every puzzle and door key is still a real `page.keyboard` press. |
| Route start | `findPath` (`src/world/pathfind.ts`) starts from the nearest open cell. | The helper's grid is 0.2 m wider than Mary, so her own cell can be blocked. Only the e2e helper uses `findPath`. |
| After a teleport | `enterStation` lets two frames run before pressing Enter. | The door Mary is at is worked out per frame; the game rightly refuses a stale door. |
| Shader compiles | ~~`reward.spec` waits until no shader has linked for 3 s before it enters a puzzle.~~ **2026-12-01 (owner):** every shader compiles during loading, behind the intro card ("Shader warm-up" below). The 3 s wait is gone; `reward.spec` and `full-run.spec` now fail if any program links after the forest is ready (`watchAfterReady`, `afterReady` in `helpers/game.ts`). | The forest stops drawing under a puzzle. Models that streamed in just before compiled on the first frame after it closed, holding the main thread for 3.4–4.6 s. |
| Time to playable | The forest ready behind the intro card (ADR 0021, dated line). Accepted by the owner, 2026-12-01. | From then on the card's click goes straight into play. |
| CI | **2026-12-01 (owner):** the `check` job (typecheck, lint, unit tests, build, bundle, size and asset checks) runs on every push and pull request. The `e2e` job runs only on demand (`workflow_dispatch`), with a 45 min timeout. The concurrency group includes the event, so a push does not cancel a manual e2e run. | The suite takes about 26 min, far over T-033's 5 min target for every push. |
| Retries and skips | CI keeps `retries: 1`. The two conditional `test.skip` calls (`boot.spec`, `desktop-input.spec`) stay. Owner, 2026-12-01. | |
| Steering simulation | Stays out of the repo (owner, 2026-12-01). | |

## Consequences

- The local suite took about 26 min on 2 workers before the shader warm-up (12–15 min before T-089's additions). Every page load now also waits for the warm-up, so the suite will be longer; it has not been timed. CI runs it on demand only.
- The shader stall was a real main-thread hitch on software WebGL. Real GPUs are not measured, for the stall or for the warm-up.

## Shader warm-up (owner's decision, 2026-12-01)

**How it works.** `src/world/ShaderWarmup.tsx`, inside the Canvas, with its steps as a pure reducer in `src/world/warmup.ts` (unit-tested in `warmup.test.ts`):

1. It loads every shipped GLB itself, through the same `useAsset` cache as the models. Loads that used to wait on another (the props behind the hangar shell, the far pine behind the near one) start at once. A GLB that fails counts as settled, and its grey box stays.
2. It waits until every loaded model is in the scene (a material of each is drawn) for two frames in a row. On its first frame a model may still change its materials: Santa's lamplight sets `needsUpdate`.
3. It compiles the whole scene: `renderer.compileAsync(scene, camera)` where the browser has `KHR_parallel_shader_compile`, otherwise `renderer.compile` (`precompile`). Without the extension `compileAsync` only logs a console warning; SwiftShader has none. `compile` walks every object, hidden ones included, so the takeoff's drop shadow is covered, along with Nova's torch, the halos, the takeoff particles and the shadow-only stand-ins' screen materials.
4. It waits for a drawn frame that adds no program. The shadow pass's depth shaders compile only when a frame draws, so that frame covers them.
5. Then `markSceneReady()`. `sceneReady()` and the intro card's `introPhase` include all of this. Mary's first frame no longer marks the forest ready.

The reduced-quality step adds no shader: it drops the halos, the particles and the drop shadow and shrinks the shadow map, which is a uniform change.

**Measured (Chromium, SwiftShader, 1280 × 720):** "after" on one worker; the "before" runs had `reward.spec` and `full-run.spec` side by side on two workers.

| | Before (Mary's first frame) | After (warm-up) |
|---|---|---|
| Programs linked after the forest was ready, `reward.spec` | 26 | 0 |
| `renderer.info.programs.length`, full run | not read | 29 at the card's going, after four solves, before the reload, after it and at the ending card |
| Programs linked after ready, full run (walking, puzzles opened, closed and solved, a reload, finale, approve, takeoff, ending card) | the run failed earlier: walking came 33.4 s after the click, over its 30 s | 0 |
| Longest frame gap after ready | not measured in this session (T-089 saw 3.4–4.6 s compile freezes under a busy second worker) | 0.8–1.6 s (full run), 1.4 s (`reward.spec`), with no program linked. Under load the gaps grow without any link (below), so the benefit is shown by the links, not the gaps |
| Intro card's first paint, Fast 4G | | 2.5–2.6 s |
| Time to playable (forest ready), Fast 4G | 2.2–2.7 s (the first frame, with grey boxes) | **8.6–9.1 s** (3 runs). Re-run on the final code while another browser loaded the machine: 12.4–20.2 s, card 3.9–8.2 s (failed) |

Where the 8.6–9.1 s goes (one run with performance marks): every GLB is fetched by 3.1 s (3,439 KB at Fast 4G is network-bound) and committed by 6.7 s. The two frames that first draw every model take 1.7 s (17 → 23 programs), the compile call 8 ms (→ 29: six programs only the compile adds), and the check frame 0.4 s. On SwiftShader most of it is drawing and compiling on the CPU.

**Under load, before the owner's decision (the five affected specs, Chromium, 2026-12-01; `boot.spec` still timed the forest ready against 10 s):**

- `--workers=2`: 16 of 17 passed. Every full-run checkpoint had 0 late links and 29 programs, and `reward.spec` had 0. Longest frame after ready: 1.0–2.3 s in the full run (340 s) and 2.9 s in `reward.spec`. **`boot.spec` failed: forest ready at 16.6 s** (card 5.2 s). A spike run of `boot.spec` beside `reward.spec` alone measured 27 s.
- Default workers (more than two on this Mac): 11 of 17 passed. `boot.spec` read 31.9 s. Walking came 55 s after the click in `cold-open.spec` and `full-run.spec` (limit 30 s), and three tests timed out. `reward.spec` still had 0 late links, but its longest frame was 4.65 s: CPU contention, not a compile.
- The old build was not timed under the same load in this session. With two specs side by side it also missed the full run's 30 s walking check (33.4 s).

**Owner's decision (2026-12-01): keep the warm-up,** accepting about 9 s to a ready forest on slow machines. "Time to playable" is now the intro card clickable (≤ 10 s on Fast 4G); `boot.spec` logs the forest ready and holds it to ≤ 30 s, so a warm-up that never finishes still fails (ADR 0021, dated line; `docs/budgets.md`). Measured after the change, on 2 workers: card clickable 3.9 s, forest ready 8.3 s; `boot.spec`, `reward.spec` and `full-run.spec` 6 of 6 passed, with 0 late links and 29 programs throughout, longest frame after ready 0.5–1.4 s.

The notes the decision was made on:

- The old 2.2–2.7 s timed the grey-box forest. The warm-up's time includes every model's download and every first compile, which used to come after "ready", during play.
- A spike that skipped drawing until every GLB had loaded (the forest is behind the snow backdrop until ready anyway) brought the card to 0.9 s and the forest to 8.1–8.6 s. It was reverted: it gains little, it is tuned to SwiftShader, and on a GPU drawing during the download would let compiles overlap it.

**Also changed:** a slow or failed GLB now holds the card on "Scanning the forest…" until it loads or fails, where the game used to start on grey boxes. A failed one does not hold it forever: checked in Chromium with the e2e build and one GLB's request aborted (a throwaway script, not in the repo). With `sleigh.glb` blocked the forest was ready in 5.7 s (no throttling), the card went after the click, and the grey-box sleigh stood in; with `mary.glb` blocked, 5.8 s and grey-box Mary. 29 programs both times. The failure logs "Model failed to load" twice, once from the model and once from the warm-up's own load.

**Not proven in the e2e runs:** SwiftShader has no `KHR_parallel_shader_compile`, so every run took the `compile` branch; the `compileAsync` branch (Chrome on a GPU) is covered only by a unit test with a fake renderer. On SwiftShader adaptive quality drops the soft effects within seconds, so the full run's takeoff drew without the drop shadow and the sparkles. Their materials are compiled by the warm-up while they are mounted, but a takeoff with them drawn has not been watched for late links. Firefox, WebKit and the mobile projects were not run.

## Owner's answers (2026-12-01)

The questions as proposed, each with the owner's answer:


1. **Shader compiles at model swap-in:** precompile as each model loads (`renderer.compileAsync`), or leave it to device QA (T-061, T-083)?
   - **Answer:** precompile every model's and material's shaders during loading, while the intro card is up, and count the forest ready only after it ("Shader warm-up" above).
2. **Suite time** against T-033's CI target: shard, trim the projects that run the full runs, or relax the target?
   - **Answer:** CI runs the quick checks on every push and the full e2e on demand ("CI" above).
3. **The two existing conditional `test.skip` calls** (`boot.spec`, `desktop-input.spec`): move them into the config's `testMatch` or `testIgnore`?
   - **Answer:** they stay, and so does CI's `retries: 1`.
4. **The steering simulation:** keep it as a unit test of `steer.ts`? It is in the scratchpad now, not the repo.
   - **Answer:** it stays out of the repo.
