# ADR 0013: The lit clay look without post-processing

Status: accepted (owner, 2026-11-20). The owner approved the look; accepted the gold bands rendering lighter than the bible gold under ACES (227,207,117 vs 212,166,52), with no satin material; accepted Santa's size in the window (about 20 px at 1280×720); and dropped the scroll's blurry writing and the flat far pines (no follow-up task). Stills are in `docs/art/t057/`.

**Superseded in part (2026-12-01, T-093, ADR 0023):** the owner asked for a cosy dusk. The sun is now `#ffd690` at 2.4, 35° up (`SUN_POSITION` (−21, 21, 21)), and the sky fill `#9aa6dc` / `#e8c7b0` at 1.0. The halo colours are brighter, the window halos wider (2.0 × 1.5 m), and Santa's lamplight is 0.4 (was 0.25). Tone mapping, exposure, the clay terms, the grade and the shadow settings are unchanged. The daylight values below stay in `STUDIO_LIGHTS`, for the sprite capture only.

## Context

T-057 joins the shipped art into one handmade clay set. The owner decided on 2026-11-20:

- No post-processing library. `@react-three/postprocessing` stays in `package.json` but is not imported.
- The JS budget is 420 KB gzip, and the game was at 411.7 KB.
- The hangar labels go. Nova stays a grey box.
- Santa moves inside his office.

Before T-057, the worst play spot (0, 4.5) measured 643,578 triangles and 89–90 draw calls (budget 650k and 150; ADR 0012 recorded 89). That spot is in front of the route hangar, measured at 1280×720 on SwiftShader with `?perf`.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Tone mapping | **ACES** (R3F's default, now set explicitly in `src/world/look.ts`) with exposure 1.2. | We compared stills (`tonemap-aces-vs-agx-tuning.png`, left to right: ACES exposure 1.0 sun 2.6; AgX exposure 0.85 sun 2.6; AgX exposure 1.0 sun 2.0). These were three early settings, taken before the final lights and the texture tints. In both AgX settings the festive red washed out to salmon-orange; ACES kept the red. Khronos Neutral was measured too: gold came out 227,183,29 (closer in hue), but the snow turned yellow (214,200,177) and the red dark (168,25,2). Neutral was not on the owner's list. |
| Lights | Sun `#fff0dc` at 2.2 from the upper left (`SUN_POSITION`). Hemisphere sky `#d9e6f5`, ground `#efe4d0`, at 1.0. | A warm key with a cool sky fill, as the brief asked. The old fill was a neutral white at 1.2 with a grey sun at 2.2. |
| Soft shadows | PCF (`shadows="percentage"`; PCFSoft is gone in three 0.187) with `shadow.radius` 4 and `shadow.intensity` 0.8. | The radius widens the 5-tap Vogel disk at no extra cost per pixel. The lighter shadows lean towards the sky fill, not black, like the reference's studio light. |
| Clay material | One edit of three's shared shader chunks (`installClayShading`, run once before the first compile). Three parts: (1) wrap lighting: the sun's diffuse light reaches 0.35 past the terminator, warmed there as if scattered inside the clay. (2) A soft rim: a surface turning away from the eye takes 22 % of its own colour, tinted by the sky. (3) A grade after tone mapping: saturation 0.92 and a slight warmth. | It applies to every lit material alike, whether Meshy GLB or code-built, with no per-material plumbing. It touches fragments only, so instancing, skinning and the shadow pass are untouched. A unit test checks that each hooked line exists exactly once in the installed three. The grade brings the rendered red to about the bible's `#c8322b` (measured 193,31,35 on a lit hangar; before it was 194,9,21). |
| Glow | Three soft additive halos in one instanced mesh, two triangles each, no bloom: one on the beacon's lamp and one in front of each cabin window. Each is a quad tilted to the fixed camera pitch and lifted along the view ray (`src/world/halos.ts`). They are held still: SPEC says nothing flashes. | Cheap glow, as the brief asked: one draw call and 6 triangles. |
| Adaptive quality | The old last step ("turn off post-processing") becomes **"soft effects off"**: the sun's shadow map goes from 2048² to 1024², and the glow halos are dropped. The order is now DPR 1.5, then DPR 1, then soft effects off. | These are the look's costly parts that can go without a shader recompile. The wrap, rim and grade are a few ALU operations and stay on. |
| Palette in the textures | New `tintPieces` steps in `pnpm assets` bring three parts of the hangar shell to bible tokens: the gold bands (paint 204,99,21) and the door rims (205,115,25) to gold `#d4a634`, and the tan arch faces (228,164,99) to cream `#f1e3c4`. The cabin's roof snow and chimney cap (218,179,139) also go to cream. `tintPieces` now checks its result: the tinted paint must average within 4 of the colour asked for. A per-channel gain makes up for highlights that clip at 255 (cream). | The colours are fixed at the source and tested, not hidden in a lighting tweak. |
| Paths | The painted paths get a soft, slightly darker edge under the cream fill: four translucent strokes of `#dcc596`, 0.3–0.9 m wider than the path (no canvas blur filter, which not every browser has). | Cream and snow are close in tone. Before, the paths measured 220,215,202 against snow at 222,221,219. |
| Stealth cloth | Silver with a sage cast (`#bcc6c2`), with three times the glints, smaller and brighter. The glints still drift on the stepped clock. | ADR 0012 noted the cloth was too green and not sparkly enough. |
| Hangar labels | Removed. The hangars are told apart by their roof props. The reindeer nameplates stay. | Owner, 2026-11-20. The labels' container was `aria-hidden`, so no accessible name or announcement came from them. The `station.*` keys stay because the puzzle overlay uses them, so no i18n key became unused. No e2e spec selects the labels. |
| Plaques | The plaques are 15 % larger. Their centre is raised along the tilted board so the lower edge stays on the roof. The solved face is now a cream check on a **dark evergreen** panel; the unsolved face keeps its red "!" on a light cream panel. | At 844×390 the icons are about 20 px. The faces now differ in tone as well as shape, so they separate in greyscale (`after-plaques-greyscale-844x390.png`). A unit test checks the tone gap. |
| Santa inside | He stands in the left window's reveal (x 17.5, z −10.05) on a 0.30 m step. His face is in the right-hand pane, clear of the glazing bar. Below the sill he is cut away by a clipping plane, because standing that far forward his belly would push out through the logs. Inside he is lamplit (his own texture as an emissive map, `#ffc46b` at 0.25) and casts no shadow. In the cutscene the plane drops away, the lamp goes off and the shadow comes back. Neither change recompiles a shader. Local clipping is switched on for the renderer; materials without planes are unaffected. | Owner: "we add santa inside later and light". At the 60° camera the 0.9 m opening in a 0.6 m deep wall shows only a thin band, so he has to stand in the reveal to read. A real light would add a light loop to every lit fragment in the scene. |
| Story beats | No change. `CABIN.santa` is read only by `Santa.tsx`. The takeoff cutscene still starts him at `CABIN.door` (he steps out; before T-057 he jumped there from outside the window). The knock still plays at the window. No test hook reads his position. | Checked with a throwaway run: knock, approve, cutscene at 1, 4 and 9 s, flow ends in `ending` (`after-cutscene-santa-steps-out-1280x720.png`). |
| Rig cuts | A cut is now a signed distance, not only a plane (`tools/assets/rig.ts`). Clipping interpolates the distance along each edge. Santa's arm (`armRadius`) is cut exactly along the shoulder plane, the 0.19 m cylinder and `armMinY` together; before, whole triangles fell on one side of the cylinder. Mary gets a `collar`: the hood rim behind her neck (0.085 m or more from the neck's axis, behind z −0.06, below 1.11 m) stays on the torso. Pip's `armMinY` goes from 0.46 to 0.42 m, so the gold cuff's lower edge rides the arm. His `armRadius` (0.09) is dropped, because it changed nothing in the old split (same 8,961 triangles without it). With the new exact cut it opened large flat caps. | These are the ADR 0009 leftovers. Before and after close-ups are in `docs/art/t057/rig-*`. |
| Harness ring | It is rounder (8 × 28 segments, was 6 × 16) and slightly fatter. | ADR 0010 left its polish to T-057. |

## Consequences

- **Scene, measured with `?perf` at 1280×720 on SwiftShader**, full quality pinned, highest of five reads per spot:

  | Spot | Before: draw calls / triangles | After |
  |---|---|---|
  | (0, 4.5), the worst | 90 / 643,578 (the first spot of the run; ADR 0012 recorded 89) | 89 / 637,194 |
  | (0, −6) | 78 / 570,742 | 78 / 564,360 |
  | (−8, −4) | 77 / 568,592 | 77 / 562,210 |
  | (8, −4) | 75 / 563,065 | 75 / 556,683 |
  | (15, −6) | 70 / 523,251 | 70 / 516,869 |
  | (−13, 4) | 78 / 566,726 | 78 / 560,344 |
  | (−14, 14) | 79 / 592,284 | 79 / 585,902 |
  | (−5, 15) | 82 / 628,410 | 82 / 622,028 |
  | (4, 15) | 83 / 626,816 | 83 / 620,434 |
  | (13, 13) | 78 / 589,274 | 78 / 582,892 |
  | (−16, −8.5) | 73 / 534,276 | 73 / 527,894 |
  | (6, 5) | 79 / 584,305 | 79 / 577,923 |
  | (−4, 4.5) | 85 / 606,818 | 85 / 600,436 |

  - Santa no longer casting a shadow pays for everything added (9.2k triangles a frame): the halos (+1 draw call, +6), the rounder harness rings and the rig caps (Mary +88 triangles, Santa +124, Pip +85).
  - Headroom at the worst spot grows from 6k to 13k triangles.
  - With soft effects off: 88 draw calls at (0, 4.5).
  - Phones were not measured (T-061).
- **JS:** 413.3 KB gzip of 420, up from 411.7 KB (+1.6 KB for the clay chunk, halos, quality step and Santa's lighting).
- **Assets:** 3D payload 3.02 MB of 8; GPU textures about 11.0 MB of 64 (unchanged: tints change texels, not sizes).
- **Against the references:**
  - The red, cream and paths now read as the reference's palette.
  - The gold bands are gold, not orange, but they render lighter than the token where the sun hits them: 227,207,117 on a lit band, against `#d4a634` (212,166,52), because ACES compresses mid-bright yellows. Before, they rendered 219,151,59.
  - The reference's bands are thinner, with a satin gradient. A satin gold would need the bands split into their own material: one more draw call (not done).
  - Shading is softer and flatter than the reference's studio render. There is no AO without a post pass.
- **Santa reads as a red-and-white figure in the lit left window**, about 20 px tall at the 1280×720 play view. That is far smaller than when he stood outside, and clearest when he knocks.
  - If the cabin fails to load, the grey-box cabin's solid walls hide him. That is the failure path only.
- **Not fixed:** the scroll's writing. Meshy's texture holds illegible scribbles in a small UV area, and 1024² was no sharper than 512² (`scroll-texture-512-vs-1024.png`), so it ships at 512².
  - A cheap code fix would be a canvas-drawn list on the sheet, but the sheet's UVs are Meshy's atlas. That needs its own small task.
- **Far pines: not fixed.** In the overview they measure luma 62–64 against 77–79 for the near rows (before T-057: 54–56 against 68–71), and they stay smoother, with no brush texture. I tried matching the baked vertex colours to the texture's mean brightness; the gain came out 0.999, so the bake is not the cause, and I took the change out. The gap more likely comes from the far LOD's simplified shape and normals or from where those rows sit on screen. It needs its own look.
- **Santa's raised shoulder:** the jagged shards and the see-through hole are gone. Smooth curved flaps of coat still lift with the arm, seen from the side and back. From the play camera his shoulders are inside the wall now.
