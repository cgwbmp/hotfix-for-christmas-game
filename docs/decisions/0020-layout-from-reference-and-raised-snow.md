# ADR 0020: The forest layout from the reference, and raised snow

Status: accepted (owner, 2026-11-20). The owner approved the positions and angles as they are, including gift-list and route at ±8°. The snow step stays as shipped: 0.18 m, a 0.5 m shoulder, and no darker path cream. The owner accepted the contact shade, the 16-tree lane, the routed reindeer trot, Santa's shorter first walk and the camera easing with the ground. Regenerating the link-preview image is planned for later (T-088). Stills in `docs/art/layout-2026-11-20/`.

## Context

The owner asked, on 2026-11-20:

> "can you change positions of hangars, like in reference image, different angels, not all strait / also can you make snow higher level then walking paths like in reference?"

The owner then chose:

- **Hangars:** match the reference. Move them to its positions and give them its varied angles, rather than only turning them in place.
- **Snow:** walkable raised snow, about 15–20 cm above the cream paths, with soft rounded edges. Mary's height follows the ground and the whole clearing stays walkable, so gameplay is unchanged.

Before this change all nine hangars faced +z on a grid (T-010, T-056), and the ground was one flat plane with the paths painted on (T-055, T-057). The worst play spot, (0, 4.5), measured 644,808 triangles with all nine solved (T-062), against a budget of 650k.

## Decisions

### Layout

| Decision | Choice | Why |
|---|---|---|
| Positions and turns | Each station has a centre and a turn (`StationDef.rot`, written in degrees in `src/game/stations.ts`; its door faces (sin rot, cos rot)). Positions were read off `references/world.jpeg` through a rough perspective fit, about 1.25 × the reference's ground scale so the group fills our wider clearing, then nudged by the constraints below. The left column's doors turn right, the right column's left, and the middle column's a little, as in the reference. Table below. | The owner's choice: positions and angles from the reference. |
| One frame per hangar | `hangarToWorld` and `worldToHangar` (`src/world/layout.ts`) turn a hangar's own metres (door at +z) into the world and back, with three.js's sign convention, which `geometry.ts` already uses for the sleigh. Every per-hangar thing is derived from it. These turn with the hangar: the door point and its trigger zone, the reindeer spot and collider, the ground props (globe, control box) and their colliders, the shell, its shadow stand-in, the roof props and their shadow stand-ins, the grey boxes, the plaque, the door screen, the door halo, and the beacon's halo. `GROUND_PROPS` and `PROP_PLACEMENTS` stay in hangar metres. | One way to place things. Nothing can be placed in the world frame by mistake. |
| Colliders | Hangars, reindeer and ground props are turned boxes (`Box.rot`). `resolveCircleBox`, `overlapsAny`, `buildGrid` and `findPath` already handled `rot` for the sleigh, so they needed no change. | Checked by the existing tests and by the new pocket test. |
| Plaques | Each plaque is turned with its hangar, then tilted back by 0.75 × the pitch in the hangar's own frame (an outer turned group in `Plaques.tsx`). At the largest turn (38°) the board still faces the camera within 27°. | The owner asked for the plaques to turn with the hangars. A test checks that each board faces the camera and is in frame at 16:9 and 844 × 390. |
| Reindeer facing | `REINDEER_FACING` (−0.5) is now relative to the hangar's turn, in the herd and in the cutscene's first pose. | They keep standing guard by their own door. |
| Paths | `PATHS` reshaped after the reference: a ring round the route hangar's snow island; a spine down the west side past the filter and engine doors; a lane along the south edge past the weather and comms doors; an east lane down between comms and navigation, with a spur to Nova's door; and a path up to Santa's office past the stealth door. Every hangar, the cabin and the sleigh keep at least 1.72 m from a path's centre line, so they stand fully on snow aprons (tested). The doors face the paths: each door point is 1.4–2.8 m from a centre line. | The reference's cream paths run between raised snow plateaus, with the hangars on snow aprons. |
| Cabin, sleigh, start | Unchanged: `CABIN`, `SLEIGH` (with `SLEIGH.rot` −π/4), the harness slots, `START` and `PIP`. | All of them still fit the reference. The owner approved `SLEIGH.rot` and the harness slots. |
| Snowall poles | Moved to (−2.2, −7.6), (8.2, 3.6), (−6.8, 7) and (14.6, −1.5). They were at (−3, −4.5), (6, 5.5), (−10, 7) and (14, −3). Each stands on the snow beside a path, clear of every door and reindeer. | The old (−3, −4.5) pole left a 0.74 m gap to the turned route hangar: a pocket. |
| Drifts | Two clusters moved along the tree line, from 1.15 and 2.05 rad to 0.85 and 2.35 rad, off the south lane's ends. | A new test: no drift reaches a path or its shoulder. |
| Reindeer trot | Each reindeer's trot to its harness slot is routed: on the walk grid at 0.7 m clearance from every set piece (not the other reindeer), pulled taut into straight legs, to a gate beside the sleigh on its slot's side, then out to the slot. Routes are built once, on first use; Santa's first leg stops 1 m shorter. | The old straight lines crossed the hangars: Vixen walked through her own hangar in the cabin shot. Tests check that no reindeer passes through a set piece, and that Santa keeps 1 m from every hangar. |
| Tree lane | `hidesTeam` counts a reindeer from its gate by the sleigh on. It skips 16 trees (17 before; the rule is under 6 %). | The south hangars' reindeer now stand within 5 m of the tree line, off camera at the cut. Counted from the cut, they skipped 3–6 trees at the south edge for nothing. The screen-space test (no shown tree covers the team, 6–11 s) still guards the lane. |

**Positions and turns** (metres; the turn is the door's, towards +x):

| Station (prop) | Centre | Turn | Door point |
|---|---|---|---|
| stabilizers (propellers) | (−9.7, −9.2) | +35° | (−7.18, −5.60) |
| gift-list (scroll) | (1.2, −13.3) | −8° | (0.59, −8.94) |
| stealth (cloth) | (10.4, −8.2) | −28° | (8.33, −4.32) |
| filter (hatch, control box) | (−15, 0.1) | +38° | (−12.29, 3.57) |
| route (globe) | (−0.8, −0.8) | +8° | (−0.19, 3.56) |
| engine (pipes) | (−15.4, 9.4) | +35° | (−12.88, 13.00) |
| weather (dome) | (−4.6, 11.5) | +14° | (−3.54, 15.77) |
| comms (dish) | (5.4, 11.5) | −14° | (4.34, 15.77) |
| navigation (beacon) | (16.1, 7.8) | −35° | (13.58, 11.40) |

### Raised snow

| Decision | Choice | Why |
|---|---|---|
| `groundHeight(x, z)` | In `src/world/terrain.ts`, pure: the distance to the nearest path centre line, then 0 up to 1.1 m (half `PATH_WIDTH`, the painted cream), a smoothstep shoulder over 0.5 m, and `SNOW_HEIGHT` 0.18 m beyond 1.6 m. It is continuous, flat at both ends of the shoulder, and its steepest slope is 0.54 (28°). Everything else reads this one function. | The owner's spec: 15–20 cm, a rounded shoulder 0.4–0.6 m wide, paths at 0. Tested for paths at 0, continuity, maximum slope and coverage. |
| Ground mesh | One mesh, one draw call, 1,239 triangles. The path edges are traced by marching squares at the shoulder's middle (0.2 m cells) and thinned where they run straight (Douglas–Peucker, 2.5 cm). Each edge is offset along the distance's gradient into rows: a flat 0.3 m band of floor, then three rows of quads up the shoulder. The flat snow is one polygon (the ground's 160 × 140 m rectangle with the paths cut out, plus the two islands the paths ring). The paths' floor is one polygon with the islands cut out. Both are triangulated with three's `ShapeUtils`. Every vertex sits on `groundHeight`; its normal comes from the slope. It builds in about 40 ms in Node; it was not timed in the browser. | Dense only along the shoulders, as the budget needs (the old plane was 2 triangles). No overlap between surfaces, so nothing z-fights. Tests: every vertex is on the function, faces point up, and 1,500 sample points are each covered, with the top within 2 cm of the function. |
| Contact shade | Vertex colours darken the ground by up to 14 % at the shoulder's foot, fading out across 0.3 m of the path floor and halfway up the shoulder (`groundShade`). | Snow is near white, so ACES clips its lit side. On its own, the 18 cm step showed as a faint line (`compare-step-shade-off-on.png`). The reference shows a soft grey line where each snow edge meets the path. This is lighting multiplied over the painted ground: the paint, its cream and the T-057 rim strokes are unchanged. |
| What stands on the snow | The trees, hangars (with their props, plaques and halos), cabin, sleigh and drifts are lifted by `SNOW_HEIGHT` as groups (`Forest.tsx`, `Scene.tsx`, `Ground.tsx`). Tests check that their footprints, trunks and drift centres are all at full snow height. Santa inside, his sill clip plane and the door screens add it too. | One lift, not a height per piece: they never stand on a shoulder. |
| What walks on the ground | Mary, Pip, Santa outside, the reindeer (by their hangars, trotting, and in harness), the Snowall poles, the nameplates, the snow puffs and the takeoff sparkles read `groundHeight` where they are. Footprints lie 2 cm above the highest ground under them, so they never sink into a shoulder. Mary's height is set every frame from her smooth position; her poses stay on the stepped clock. | The owner's spec. The cutscene keeps its own heights (the lift-off); the ground is added where things are drawn, so `cutscenePose` and its tests keep their data. |
| Camera | The camera's aim follows the ground under Mary (or under a shot's aim point), eased at 3 per second, so it rises onto the snow with her without a jolt. A cut snaps it. | "Smoothly for the camera." The step is 18 cm, about 3 px at the play distance, so the easing is all that shows. |

## Consequences

### Budgets

Measured with `?perf` at 1280 × 720 on SwiftShader (dev server, full quality pinned, highest of five reads per spot). There were 23 spots: the nine new door points, the old worst spot (0, 4.5), the cabin door, the start, and eleven more round the middle and the south row.

| Where | Before (T-062; re-read today: 93 / 644,132 locked at (0, 4.5)) | Draft layout, flat ground (before the last hangar moves) | After (final layout and raised snow) |
|---|---|---|---|
| Worst spot, locked | (0, 4.5): 92 draw calls, 644,130 triangles | Route door (−0.19, 3.56): 89, 639,420 | Route door (−0.19, 3.56): **90, 640,981** |
| Worst spot, all nine solved | (0, 4.5): 93, 644,808 | not measured | Route door: **90, 641,335** |
| Worst spot, soft effects off, all solved | (0, 4.5): 91, 644,784 | not measured | Route door: **88, 641,311** |
| Old worst spot (0, 4.5), locked | 92, 644,130 | 87, 634,927 | 88, 636,488 |
| All 23 spots | | | 72–90 draw calls, 503,539–641,335 triangles |

- **Triangles:** the ground went from 2 triangles to 1,239. A draft of the turned layout on flat ground read 639,420 at the route door, about 4.7k under the old worst. That is indicative only: the final hangar moves came after it. Headroom at the new worst spot is 8,665 triangles (5,192 before).
- **Draw calls:** the ground is still one draw call. The worst is 90, against a budget of 150.
- **JS:** 429.1 KB gzip, against a budget of 600 (was 425.3, so +3.8 KB). That covers the height function, the mesh builder, the routed trots and the hangar frames.
- **Load:** the ground mesh builds in about 40 ms in Node; it was not timed in the browser. The trot routes are built when the scene mounts (the tree lane needs them): one 0.5 m walk grid and nine searches.
- **Phones:** not measured (T-061).

### Tests added

- The no-pockets test now checks every pair of colliders, and every collider against the clearing's edge.
- The e2e walk helper's wider grid reaches every door.
- Each door and its turned plaque are framed, facing the camera.
- The reindeer trots and Santa's walk keep clear of the hangars and set pieces.
- `groundHeight`: paths at 0, its height and shoulder width, continuity and maximum slope, set pieces on the snow, and poles off the shoulders.
- The ground mesh: its triangle count, every vertex on the function, faces pointing up, and coverage.
- The drifts keep off the paths.

Tests whose data changed were rewritten in each hangar's own frame, with the same rules: halos, hangar props, ground props and the reindeer gap.

### Against the reference

Side by side: `compare-reference-vs-after-overview.png`.

**What now matches the reference:**

- **Arrangement:** the stabilizers, gift-list and stealth hangars across the top, with the cabin at the top right and the sleigh at the top left. The filter and route hangars across the middle, with the route hangar on its own snow island. Engine, weather, comms and navigation along the bottom.
- **Turns:** the outer columns turn as the reference's do (left column right, right column left, 28–38°).
- **Paths:** cream paths run between snow aprons, and the doors open onto them.

**What still differs:**

- **Middle column:** the reference's gift-list and route hangars look nearly straight. They are at ±8° here, so that none stands square; that is under the brief's 10–40°.
- **Spread:** our clearing is wider than the reference's, so the hangars sit further apart.
- **The step:** in the reference it is a crisp white slab with visible thickness over a clearly darker cream path. Here it is 18 cm, about 3 px of height from the play camera. It reads through the shoulder's shading and the soft grey contact line, so it looks like a soft rounded lip rather than a slab (`after-mary-path-onto-snow-close-1280x720.png`). At 844 × 390 the shoulder is about 9 px wide and shows only as a faint line (`after-phone-route-door-844x390.png`). The kept T-057 path colours stay close to the snow, which is the biggest remaining gap.
- **Unchanged since ADR 0012:** the reference's globe stands right of the door and its reindeer stand on varying sides; here they stay as ADR 0012 placed them.
- **Path out:** there is no path out of the clearing behind the sleigh.

**Stills:**

- `compare-step-shade-off-on.png` was taken during development, before the last path nudge, at the same camera: the step without, then with, the contact shade.
- `layout-map-top-down.png` is a data plot of the layout, not a render: colliders, paths, door zones, poles and the reindeer trot routes.

### Not done

- `public/og-image.jpg` (`pnpm og`) still shows the old layout.
- Phones are not measured (T-061).
- No e2e has run (T-089).

## Open for the owner

1. **The layout and turns:** approve them? Gift-list and route are at −8° and +8° (the reference shows them almost straight). Turn them further, to 10–15°?
2. **How strong the step reads:** 0.18 m over a 0.5 m shoulder, with a 14 % contact shade. The two levers within your spec are 0.20 m and a 0.4 m shoulder: steeper, up to 37°, so the test's 30° cap would change with your OK. A deeper path cream would do more than either, but it changes T-057's path colours, which this task kept.
3. **The contact shade:** it darkens the outer 0.3 m of the path floor by up to 14 %. It is lighting, not paint, but it does change how the path's edge looks. Keep it?
4. **The tree lane:** `hidesTeam` now counts each reindeer from its gate by the sleigh. The lane is 16 trees; you approved 17.
5. **The trots:** they are routed round the hangars, so they are longer in the same 4 s, and the reindeer trot faster. Santa's first leg is 1 m shorter.
6. **The camera:** it eases up and down with the ground (3 per second). Keep it, or hold the camera at a fixed height?
7. **The Open Graph image:** `public/og-image.jpg` still shows the old layout. Regenerate it with `pnpm og`?

### For T-089 to re-check (no e2e ran here)

The walk helper (`tests/e2e/helpers/walk.ts`) imports `COLLIDERS` from `layout.ts`. It keeps no copy of its own, so it already uses the new layout. A unit test checks that its wider grid reaches every door from the start. Re-check:

- **`full-run.spec.ts`, desktop and `mobile-landscape`:** `walkTo` and `joystickTo` on the new routes, especially round the turned corners. The no-pockets test now covers corner gaps and the clearing's edge.
- **`enter-station.spec.ts`:** the walks to the engine and stabilizers doors, the navigation teleport.
- **`edge-arrows.spec.ts`:** from the start (−16, −8.5), the comms door at (4.34, 15.77) must still be off screen, and the navigation arrow hidden.
- **`mobile/touch.spec.ts`:** the walk to the stabilizers door; the engine-door teleport at 640 × 360, with the Enter button and the preview bubble.
- **`finale.spec.ts`:** `walkToStation('cabin')`. The cabin door is unchanged; the path to it is new.
- **`share.spec.ts`:** the picture is still 1200 × 630, now 1,082,597 bytes, and it frames all nine hangars and the cabin.
- **Frame time:** the ground mesh and the routed trots add work at mount; watch frame times under load (the T-089 cause is still open).

**Update (owner, 2026-11-29):** only the Snowall pole to the right of Comet (8.2, 3.6) stays. The other three poles and their colliders are removed (`SNOWALL_POLES` in `layout.ts`). The screens above the hangar doors are unchanged.

**Update (owner, 2026-11-29):** the camera on top of that pole turns to follow Mary, stepped at up to 120°/s (ADR 0011). That adds 2 draw calls (the camera and its shadow) and no triangles. At the route door (−0.19, 3.56), it reads 92 draw calls and 632,383 triangles locked (it was 90), which leaves 17,617 triangles of headroom.

**Update (owner, 2026-11-29):** ring trees whose crown would reach into Santa's office are left out. That means the model's whole footprint (±3.8 × ±3.05 m, roof included) against the widest crown at each tree's scale. Six of 366 trees go (`treeRing` in `layout.ts`); a layout test checks it. The rest keep their tint, shape and turn: each tree carries its `seed`, its place in the full ring.

**Update (owner, 2026-11-29):** the Snowall screens above the nine hangar doors are removed (`HangarScreens` in `src/world/Snowall.tsx`). Snowall now shows only on the one pole and in the chat. SPEC.md's character line still says "over hangar doors".

**Update (owner, 2026-12-01, T-092, ADR 0022):** the sleigh is turned 180° (`SLEIGH.rot` 3π/4), so the harness slots now stand in the clearing, south-east of the sleigh.
- **`START`:** moved from (−16, −8.5) to (−20, −8), because the old start lay among the rows.
- **Trots:** the T-090 trot routing (0.7 m, to a gate, then out to the slot) is replaced. The walk grid now runs at 1.0 m from the set and from the other reindeer's spots, with string-pulling, waits so that no two reindeer cross, and a turn on the spot in the slot.
- **Santa:** he comes in along the north edge after the cut, to the sleigh's far side.
- **Tree lane:** it is 1 tree (it was 16).
- **T-089 re-checks:** `full-run.spec.ts` (Mary at `START`) and the finale timing.
