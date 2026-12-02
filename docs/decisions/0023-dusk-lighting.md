# ADR 0023: Dusk lighting

Status: accepted (owner, 2026-12-01, T-093). The owner approved the dusk as shipped (the sun 35° up, golden), had the flight shadow's disc dropped to the ground past the outer crowns (done below), and kept the tan paths, the sleigh's real shadow in the final close-up and no fog or horizon. Supersedes in part ADR 0013 (the sun, the sky fill and the halo colours). Stills are in `docs/art/dusk/`.

## Context

The owner's request (2026-12-01, verbatim): "lets make lights more cozy, sunset/dusk".

ADR 0013 lit the forest like the reference's daylight studio: a near-white sun `#fff0dc` at 2.2, 57° up, and a pale sky fill `#d9e6f5` at 1.0, under ACES at exposure 1.2. The brief for this task:

- a low, warm sun with longer soft shadows, and a cool blue-violet fill for the shadows;
- a warmer, slightly darker mood, without going dark or murky;
- the lit things (cabin windows, solved doors, the beacon, Nova's torch, the takeoff sparkles) glowing more, with the existing halos and no bloom pass;
- everything still readable: props, plaques (in greyscale too), characters at 844×390, white snow, visible paths.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Sun | `#ffd690` at **2.4** (was `#fff0dc` at 2.2), from `SUN_POSITION` **(−21, 21, 21)** (was (−14, 30, 14)): **35° up** (was 57°), same azimuth, about 36 m out as before. | A golden sun. A rosier one (`#ffcc98`, tried first) turned the lit snow pink (212,194,185), because the violet fill already adds red and blue. On flat ground the lower sun gives 15 % less light (wrap term (sin e + 0.35) / 1.35: 1.65 against 1.93), so the world darkens with the sun slightly brighter. Shadows are about twice as long (cot 35° = 1.41, against 0.66). |
| Sun direction, kept | Only the elevation changed. | `shadowFallsInside` uses only the sun's x and z, so the same tree sectors cast into the clearing (ADR 0011) and the triangle counts do not change (measured below). The sun stays 36 m out, so the sun-side near rows stay past the shadow camera's near plane. |
| Elevation floor | sin(elevation) > 1/3, about 19.5°; a unit test checks it (`look.test.ts`). | The clay's warm scatter band applies where N·L < 1/3 (`1.0 - clayNL * 3.0`). Below that, flat snow would get it and turn orange. |
| Sky fill | Hemisphere sky `#9aa6dc`, ground `#e8c7b0`, at **1.0** (was `#d9e6f5`, `#efe4d0`, 1.0). | Blue-violet from above, so shadowed snow goes lavender (144,136,150) against warm cream in the sun (212,198,184). The ground term is a warm bounce under round shapes. |
| Exposure and tone mapping | **Unchanged:** ACES at 1.2. | The cabin's room and Santa's lamplight are tone-mapped. Lowering exposure would dim them with everything else; darkening through the lights keeps them as bright as before, so they read brighter against the world. |
| Grade | **Unchanged:** saturation 0.92, warmth (1.0, 0.995, 0.985). | The warmth comes from the lights. The grade is shared with the sprite capture page, so changing it would change the next sprite render. |
| Shadows | **Unchanged:** PCF, radius 4, intensity 0.8, map 2048² (1024² with soft effects off), camera ±34 × ±30. | At 35° the map covers about 1.45 times more ground along the sun's azimuth, so the edges are a little softer, which suits the dusk. The play view and the wide takeoff shots stay inside it. |
| Background | `#b9adc4`, a dusk mauve, in `LIGHTS.background` (was `#e9eef2` in `Scene.tsx`). | At the fixed 60° pitch and 40° field of view the horizon never enters the frame, so the background shows almost nowhere. Fog was not added: it would only reach the edges of the overview, and the additive halos would need it turned off. `PALETTE.sky` stays: the game does not use it (only the T-051 spike tool does). |
| Halos (additive, not tone-mapped) | **Beacon** `#c0361c` (was `#9a2a16`). **Cabin windows** `#c47c3c`, 2.0 × 1.5 m (was `#6e4a22`, 1.7 × 1.3). **Solved hangar doors** `#a8662c` (was `#7a4a1c`), same size, so the clearance under the plaque that `halos.test.ts` checks is unchanged. **Nova's torch glow** `#b08a1c` (was `#8a6a12`). | Brighter and, on the windows, wider: they read as home against the dimmer snow. Additive light also clips less on darker snow, so the same colour already shows more than before. |
| Santa's lamplight | Emissive 0.4 (was 0.25). | He stays lit in the window against the brighter window halo. |
| Takeoff sparkles | `#ffd98a`, a light warm gold (were the gold token `#d4a634`). Size, blending and timing unchanged. | The token is a paint colour; against the dimmer snow it read as dull dots. Only the per-vertex colour changes: the flakes and puffs share the material. |
| Sprites | The clay sprite capture page (`src/debug/capture/page.ts`, dev-only) now uses `STUDIO_LIGHTS`, the ADR 0013 daylight values, kept in `look.ts`. | The puzzle pieces and avatars sit on opaque UI cards. Without this, the next `pnpm sprites` run would have rendered them in dusk light. |

## Consequences

- **Measured pixels** (1280×720, SwiftShader, same cameras; `docs/art/dusk/`):

  | Where | Before | After |
  |---|---|---|
  | Snow in the sun (cabin view) | 223,220,215 | 212,198,184 |
  | Snow in shadow (the pole's shadow now falls there) | 223,220,214, lit | 144,136,150 |
  | Path in the sun | 212,202,181 | 199,174,140 |
  | Cabin windows, left and right | 198,154,120 and 177,117,71 | 224,173,122 and 212,140,83 |
  | A solved door's halo | 251,72,50 | 255,91,59 |
  | A lit hangar's red | 192,30,34 | 161,19,23 |

  The snow reads as snow: cream in the sun, lavender in shade. The paths contrast more with the snow than before: tan on cream, where they used to be almost the snow's colour.
- **The beacon, Nova's torch and the sparkles:** their halo colours are brighter, but their contrast with what is around them was not measured. Next to the beacon, the pixels are darker than before (luma 227 → 199 just above the lamp), because the hangar and the snow under the additive halo darkened. The lamp and the lens themselves are unlit colours and did not change.
- **Mary at a solved door, 844×390** (`after-phone-mary-at-solved-route-door-844x390.png`): the brighter door halo sits on the door and does not wash over her.
- **Plaques in greyscale** (844×390, `after-phone-plaques-greyscale-844x390.png`): the unsolved "!" panels measure luma 132–157 (before 163–194), and the solved check panels 55–73 (before 77–87). The smallest gap drops from 76 to 59, and the faces still separate clearly in tone.
- **Budgets:** unchanged. The same tree sectors cast, and every read matched the reads taken before the change on the same tree:
  - The route door (−0.19, 3.56): 94 draw calls and 621,941 triangles.
  - The cabin door: 77 and 507,300.
  - The start (−20, −8): 78 and 518,623.
  - The reduced-motion takeoff: at most 96 and 637,159.
  - The takeoff: at most 86 and 559,319, and 66 and 437,509 at the final close-up.
  - Measured at 1280×720 with `?perf`, full quality pinned, the highest of five reads, and every 100 ms step on a fake clock for the takeoff. No new draw calls, triangles or JS beyond a few constants. At the cabin, one of the five reads after the change caught soft effects off for a moment, before the pin restored it; the other four read 77 and 507,300, the same as before.
  - **Against the earlier docs:** these baselines are lower than the T-092 lines in `docs/budgets.md`.
    - **Both takeoff maxima:** 2,596 lower, exactly two pines of 1,298.
    - **The final close-up:** 1,298 lower, one pine.
    - **Likely cause:** that matches the ring tree (seed 28) taken out in ADR 0022's last update.
    - **The route door:** 10,442 lower (632,383 on 2026-11-29), with 94 draw calls against 92. One pine does not explain that, and the rest was not looked into.
- **Adaptive quality:** with soft effects off, the halos, Nova's glow, the sparkles and the snowfall still go, and the shadow map still drops to 1024² (`after-soft-effects-off-some-solved-1280x720.png`).
- **Reduced motion:** only colours, intensities and the sun's elevation changed. Nothing new animates or flashes.
- **The flight shadows:** the lower sun throws the sleigh's shadow 21 m out at 15 m up (it was 10 m).
  - **The shadow-map silhouette** now shows on the snow in the top-right corner from about 13 s, and in the final close-up (`after-takeoff-13_5s-1280x720.png`, `after-takeoff-final-close-up-1280x720.png`).
  - **The soft drop disc** (`flightShadow`, ADR 0022) follows the same sun. From about 13.5 s it lands past the outermost tree row: ring factor 1.9–2.14, against 1.81 for the outermost tree. Before, it was about 1.6, over the crowns.
  - **Fixed (owner, 2026-12-01):** the disc lies where the real shadow does.
    - **In the clearing:** on the ground.
    - **Over the ring's rows:** on the crowns (4.5 m).
    - **Past the outer crowns:** back on the ground.
    - **The outer edge** (`crownsOuter()` in `cutscene.ts`) is the outermost ring tree plus its widest crown (`MAX_CROWN` × its scale), counted against the ellipse's shorter radius: a ring factor of about 1.92. The disc eases down over the last 0.1 inside that edge.
    - **The test** (`cutscene.test.ts`) checks the disc's height equals the ground's all round the ring past that edge, and at every 100 ms of the flight where its point lies there (the end of the flight does). Over the rows, it sits on the crowns.
    - **Stills re-taken:** `after-takeoff-12_5s`, `13_5s` and `after-takeoff-final-close-up`. The disc no longer floats beside the silhouette.
- **The share picture** draws the live scene, so it is now at dusk. The committed Open Graph image is not regenerated.
- **Santa in the window:** the wider, brighter window halo lightens his coat a little (`cabin-window-crop-3x-before-left-after-right.png`). His beard and hat still read.
- **Not done:**
  - **A dusk horizon** (the owner chose none): the background colour is not visible from the game's camera, so the brief's "background or horizon tinted to dusk" shows only as the warm light on the snow. Fog or a sky gradient would be the options (below).
  - **The footprints** (`#687a94`, unlit) were not checked on the dusk snow.
  - **Two before stills** (`before-some-solved-*`, `before-phone-plaques-*`) carry a chat bubble that the after stills do not have.

## Owner's answers (2026-12-01)

1. **The dusk:** approved as it is (the sun 35° up, golden).
2. **The flight shadow past the trees:** drop it to the ground, matching the real shadow. Done (Consequences).
3. **The paths:** keep them tan in the sun.
4. **The sleigh's real shadow** in the final close-up: keep it.
5. **The sprites:** not put to the owner. By default they stay on the daylight studio light (`STUDIO_LIGHTS`).
6. **A dusk horizon:** none. No fog and no sky gradient.
