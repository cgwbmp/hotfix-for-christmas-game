# ADR 0016: Cold open and takeoff: camera paths as data

Status: accepted (owner, 2026-11-20). The owner approved the cut at 3.5 s, the take-off lane and the later walk unlock; asked for a shorter flight that ends over the forest; and chose Nova's look (below) while T-008 is still open. Stills in `docs/art/t060/`.

## Context

T-060 polishes the first 30 seconds and the last 15 (SPEC "How a session goes", steps 1 and 8).

Before this task:

- **Cold open:** a close-up on Mary, then an eased zoom out.
- **Takeoff camera:** ad-hoc maths inside `cutscenePose`.

T-055 left two problems (owner, 2026-11-19, ADR 0011):

- The trees hide the team while it waits in its harness rows.
- The lead (Nova, grey box) leaves the top of the frame at lift-off.

The harness slots and `SLEIGH.rot` are approved and stay as they are. The JS budget had 2.5 KB of headroom (417.5 of 420 KB).

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Camera paths | **Data:** keys are typed tuples `[ms, x, z, zoom, kind?]` in `src/world/cameraPath.ts`: the ground point the camera aims at, and its zoom.<br>**Interpolation:** `sampleCamera` uses a monotone cubic: Catmull-Rom slopes, limited as in Fritsch–Carlson, flat at the ends and beside cuts. The camera never overshoots a key.<br>**`kind`:** `cut` jumps to the key; `via` only shapes the smooth move; `still` is a key that only reduced motion uses.<br>**Playback:** `cameraStore.shot` holds the path that is playing. `CameraRig` samples it, keeps its usual damping, and snaps zoom and position when the camera passes a cut. | The paths are data, not code, and are unit-tested. Tuples keep the minified keys small. The pitch never changes, because the glow halos (ADR 0013) and Nova's blur are tilted for the fixed 60° camera. |
| Stepped and smooth | The camera moves smoothly on the wall clock. Santa, Mary, the reindeer, the sleigh and the particles still pose and move on the 12 FPS stepped clock. Every cut falls on a whole frame of that clock (3.5 s is frame 42; 9 s and 11.5 s for reduced motion), so the actors and the camera change on the same tick. | SPEC "Animation style". Tested. |
| Cold open | **Before the buzz:** the camera holds a close-up on Mary herself (`COLD_OPEN_CLOSE`).<br>**Buzz:** Mary jolts upright, digs in her satchel and brings the phone up (`MARY_BUZZ`: 12 frames, then her phone pose). The camera pushes in to 8.4 m.<br>**Santa's line:** the camera swings across the clearing to his window, rising to zoom 0.72 on the way. Santa knocks for the whole cold open (`urgent` now includes the `coldOpen` flow).<br>**Chat closes:** the camera swings back and pulls out to the play view. Walking unlocks when it lands, 2.6 s later.<br>**Framing:** while the chat is open, the camera aims to the right of its subject, so Mary and the window stay left of the panel at both 1280 × 720 and 844 × 390 (tested). | The story order is unchanged: close on Mary, the buzz, three lines, then the pull-out. The chat's own events drive the beats, as before, so a changed chat speed keeps them in step. |
| Close-up aimed at Mary | Before the buzz the camera plays a one-key shot on Mary instead of following her, and the return path ends at the clamped play aim (`PLAY_START`). | Following Mary, the camera clamps its aim inside `CAMERA_BOUNDS`. At her start that aim is 5 m off her, so the old close-up showed her at the top left (also visible in T-057's `after-cold-open` still). |
| Reaction waits for Mary's model | The buzz sets `worldFx.buzzAt`. Mary reacts, and starts the camera's look across, on the first stepped frame her model is on screen, or `REACT_WAIT_MS` (3 s) after the buzz at the latest. The pull-out also waits until the camera has held on Santa for `SANTA_HOLD_MS` (1.5 s). | On SwiftShader the phone buzzed before Mary's GLB had loaded, so the reaction played on the grey box, and the chat closed before the camera reached Santa. The phone still opens on the buzz, as the e2e specs expect. The worst case adds about 2 s before walking; the test bounds it under 15 s. |
| Takeoff beats | **0–3.5 s, on the cabin door:** Santa steps out and walks along the front of the cabin, clear of Mary and Pip. The reindeer leave their hangars from 1 s.<br>**3.5 s:** cut to the sleigh. Santa is moved during the cut and walks the last stretch.<br>**Until 7.8 s:** the reindeer trot into their slots.<br>**8 s:** Santa boards.<br>**9–14 s:** lift-off: 13 m up and 8 m along the take-off (it was 14 m up and 24 m along), so the team ends over the tree ring (owner, 2026-11-20).<br>**Camera:** pushes in on the team as Santa boards, then follows it up, pulling out from zoom 0.82 to 1.5. From 13.5 s it eases 2–4 m back towards the clearing, and the trees fill the frame below the team.<br>**Total:** 15 s, unchanged. | The walk from the door to the sleigh is 36 m. In one shot that was a 7 m/s slide; the cut keeps his walk at walking pace. The harness slots and `SLEIGH.rot` are untouched; the flight's direction is unchanged. |
| Lead in frame | Tested with the real perspective (fov 40°, pitch 60°, `DISTANCE × zoom`). On every stepped frame from 9 to 15 s, these stay within ±0.8 of the frame's height (room for the rig's easing behind the keys) and ±0.9 of its width: Nova's hooves and antler tips, the sleigh, and Santa. This holds at 16:9 and at 844 × 390, with and without reduced motion. | This turns the owner's leftover into a test. The old path fails the same projection: at 13 s Nova's antlers reached 1.009, and 1.065 from 14 s. |
| Trees in front of the team | While the cutscene runs, `hidesTeam` scales two kinds of ring tree to nothing: those the camera would see in front of the team, and those the team would fly through. It works from the team's positions every 0.25 s, from the cut to 12 s.<br>It skips 17 of 366 trees, a lane along the take-off. The instance count does not change, so no mesh is rebuilt, and the trees come back when the cutscene ends.<br>A screen-space test checks that no tree still shown covers a reindeer or the sleigh from 6 to 11 s. The test fails when every tree is shown. | Camera framing alone cannot clear them, because the rows stand in the ring (ADR 0011). A fade would need transparent pines: sorting problems, a shader change, and bytes. The lane opens while the camera is on the cabin, so nobody sees the trees go. |
| Particles | One `Points` draw call (`src/world/TakeoffFx.tsx`), using the glow's soft round texture.<br>**Snow:** 240 flakes in a 48 m tile that wraps round the camera's aim point, so they stay put in the world. They fall at 1.2 m/s with a slight sway.<br>**Sparkles:** 90 gold sparkles shed from the sleigh and the team from 8.6 s. Each drifts down for 1.5 s.<br>**Timing:** both step on the 12 FPS clock, and nothing flashes.<br>**When:** mounted only while the cutscene runs. Off with reduced motion, and once the soft effects are off. | The cheapest form: no new library, no shader, about 0.5 KB of JS. |
| Music swell | At takeoff the forest layers play at full gain at once. The takeoff-only parts (choir, walking bass, descant) ramp from 0.001 to full gain over 9 s, so the full mix arrives as the sleigh lifts off. | SPEC "Sound": the full warm tune plays at takeoff. The ramp starts at 0.001, not 0, because the scheduler skips a track whose gain reads 0. |
| Reduced motion | Follows the existing `prefers-reduced-motion` pattern, in which poses hold still. The camera holds still and cuts between the keys it keeps:<br>**Cold open:** Mary, then Santa's window, then the play view.<br>**Takeoff:** the door, the sleigh, then two held wide shots of the climb, with a cut at 11.5 s.<br>No particles. | "Gentler or cut": cuts, with no camera motion at all. |
| Nova (owner, 2026-11-20; T-008 still open) | The herd's shared model, with a glowing **yellow lamp on her forehead**: an unlit sphere and a soft additive sprite using the glow's texture (`haloTexture`), its colours in `halos.ts` (`NOVA_LAMP`), dropped with the soft effects like the other halos. Her gold star tips and the privacy blur stay until navigation is solved; reveal and redacted name unchanged. Tips, lamp, glow and blur are placed at the bind pose (measured on the GLB: antler tips ±0.29, 2.0, 0.47; forehead 0, 1.6, 0.8) and fixed to her Head part with `attach`, so they follow every pose. Her model casts no shadow; her grey box, on `SHADOW_ONLY_LAYER`, stands in for it. If the model fails to load, the grey box with tips and blur stands in, as before. | Owner's choice. With her model also in the shadow pass, the worst play spot measured 650,930 triangles (budget 650k); the stand-in brings it to 644,062. About 0.2 KB of JS. |
| End of the takeoff | When the final card opens, the camera jumps back to Mary. | The camera used to swoop back across the forest under the final card. |

## Consequences

**Measured durations** (dev server, headless Chromium on SwiftShader, 1280 × 720, a fresh save, chat at normal speed):

- **Takeoff, approve to `ended`:** 14.999–15.047 s over sixteen runs.
- **Cold open, navigation to walking:** 12.8–14.9 s over five runs (final code). That includes 2.8–4.1 s before the scene was ready, and the slow-load waits above.
- **By design, from the start of the chat:** 9.8 s when Mary's model is in at the buzz, and at most 11.9 s when the 3 s fallback fires (unit-tested under 15 s).

**JS:** 419.6 KB gzip of 420 (429,677 bytes; 403 bytes of headroom). Before T-060: 417.5 KB.

**Draw calls and triangles** (`?perf`, 1280 × 720, SwiftShader, full quality pinned, highest read, overlay polled every 150 ms):

| When | Draw calls | Triangles |
|---|---|---|
| Takeoff, whole run (the highest at the cabin door) | 72 | 524,449 |
| Takeoff, lift-off (shorter flight, Nova on the model) | 60–61 | 441k–458k |
| Cold open, load to 22 s (before Nova's model) | 73 | 527,894 |
| Worst play spot (0, 4.5), zoom 1, with Nova's model: locked / all solved | 89 / 91 | 644,062 / 644,742 |
| Takeoff with soft effects off | 2 fewer during the lift-off (halos and particles) | 6 fewer (the halos) |

- **Stills:** frames were taken in real time on SwiftShader, which renders at 1–3 fps under load. The "00s" cold-open frame is 3.9 s after navigation and still shows grey boxes. The Santa-knocks still comes from a fake-clock capture of an earlier build (the same Santa keys). Mary's reaction is too quick to catch in-game at that frame rate, so `mary-buzz-reaction-poses.png` (rendered from the shipped GLB) is the evidence for it. Nova's close-ups (`nova-play-blurred`, `nova-solved`) use a one-key camera shot aimed at her, since the play camera's clamp keeps her at the edge there; `nova-takeoff-lamp-crop-from-11s.png` is a crop of the 11 s takeoff frame.
- **Before T-060:** the takeoff was last measured in T-055, at 85–91 draw calls and 385k–411k triangles from 9.5 to 15 s, before T-057's look. It was not re-measured before this change.
- **Skipped trees:** they still count as instances, so the triangle count does not drop for them.
- **Worst play spot before T-060:** 89 draw calls, 637,194 triangles (T-057). Headroom there is now 6k triangles.
- **Budgets:** both are met: 150 draw calls, 650k triangles.
- **Phones:** not measured (T-061).

**Other effects:**

- **First-visit loading:** on a first visit that loads slowly, the cold open's first frames can still show grey boxes. If Mary's model arrives more than 3 s after the buzz, she skips the reaction.
- **Sparkle cost:** the sparkles call `cutscenePose` once per live sparkle per frame (up to about 30). This is cheap, but it is per frame.
- **Chat previews:** the two ending lines show as previews over the cabin shot. On 844 × 390 they cover part of the right of the frame for the first seconds. This behaviour existed before T-060 and is unchanged.
- **Interfaces:** `cameraStore.target` is replaced by `cameraStore.shot`, and `cutscenePose` no longer returns a camera.

## Owner's answers (2026-11-20)

1. The cut at 3.5 s, with Santa moved during it: approved.
2. The 17-tree take-off lane (20 before the shorter flight): approved.
3. The later walk unlock in the cold open: approved.
4. The flight: shortened so the team ends over the forest (done above).
5. Nova: the shared model with a yellow forehead lamp, star tips and blur kept (done above), chosen while T-008 (legal) is still open.

## Update (2026-11-20, T-090, ADR 0020)

- **Harness slots, sleigh and camera keys:** unchanged by the layout from the reference.
- **Reindeer trot:** each reindeer's trot is now routed round the hangars and set pieces, to a gate beside the sleigh and then out to its slot, in the same 4 s. The old straight lines crossed the hangars.
- **Santa:** his first leg ends at x 15.6 (was 14.6), clear of the stealth hangar's cloth.
- **Tree lane:** `hidesTeam` counts each reindeer from its gate on, and skips 16 trees (17 before). The approved lane is otherwise unchanged.
- **Heights:** characters walk on `groundHeight`, which the renderers add, so the cutscene's own heights and its tests are unchanged.
- **Takeoff stills:** `docs/art/layout-2026-11-20/`. The takeoff's draw calls and triangles were not re-measured.

## Update (2026-12-01, owner, T-092, ADR 0022)

- **Unchanged:** the 3.5 s cut, the 15 s length and the beats at 8 s (Santa boards) and 9 s (lift-off).
- **The cut:** it aims at the team on its new side of the sleigh, `SLEIGH.centre + (4, 2.5)`.
- **The flight:** it swings round over the north row of hangars to screen-right (+x) and climbs 15 m. It ends over the north tree ring, with only forest below Santa (owner, 2026-12-01).
- **The last 3 s:** the camera pushes in on Santa (`onSanta` keys). It ends 6 m from him, with Santa at the frame's centre.
- **The "lead in frame" rule:** it now runs from lift-off to the push-in (12.5 s, or 14.25 s with reduced motion).
- **Reduced motion:** wide stills at 9, 10.5, 11.5, 12.5 and 13.5 s, then a close-up on Santa from 14.25 s.
- **The tree lane:** sampled to 15 s, it hides 1 tree (it was 16).
- **Budgets:** the takeoff measured at most 86 draw calls and 561,915 triangles at 1280 × 720, and 92 and 632,469 with reduced motion.
- **Drop shadow:** a soft drop shadow follows the sleigh in the air (1 draw call, off with the soft effects).
