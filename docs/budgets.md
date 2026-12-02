# Performance budgets

Status: **proposed** (T-006, 2026-11-18). The owner may adjust any number; record changes here with the date.

Measure with the dev perf overlay (`?perf` on a dev build) and the Playwright load test (T-032). A device that could not be measured is listed as **unconfirmed**, never assumed to pass.

## Frame rate

| Target | Budget |
|---|---|
| Desktop, integrated GPU, 1080p | 60 fps |
| Reference phones | ≥ 30 fps, target 60 |

Adaptive quality: when the average frame rate stays below **45 fps for 3 s**, the game first lowers the device pixel ratio (1.5, then 1), then turns off the soft effects: the sun's shadow map drops from 2048² to 1024² and the glow halos go. There is no post-processing pass (owner, 2026-11-20); this last step replaced "turn off post-processing" in T-057 (ADR 0013). Each step is logged in the perf overlay. DPR is capped at **2** (1.5 on phones under load).

## Scene (forest, with the full instanced tree ring)

| Item | Budget |
|---|---|
| Draw calls | ≤ 150 |
| Triangles on screen | ≤ 650k (raised from 300k by the owner, 2026-11-18, after the T-051 spike measured 630k with the full tree ring; confirm on real phones in T-061) |
| GPU texture memory | ≤ 64 MB (KTX2/Basis) |
| Per character (Mary, Santa, Pip) | ≤ 15k triangles (T-057, 2026-11-20: ship Mary 9,820, Santa 9,286, Pip 9,046; T-095, 2026-12-01: Mary 9,712 with the hoodie hem cut; T-096, 2026-12-01: Pip 9,069 with the arm radius) |
| Per reindeer | ≤ 8k triangles |
| Shared hangar shell | ≤ 10k triangles (T-056, 2026-11-19: ships 8,191, instanced, one draw call for all nine; its shadow comes from a grey-box stand-in) |
| Per roof prop | ≤ 5k triangles (T-056, 2026-11-19: ships stabilizers 4,169 (two per hangar), beacon 4,386, dome 3,854, globe 3,248, control box 3,086, dish 2,576, scroll 1,695; code-built pipes 2,840, cloth 1,920, plaque 324) |
| Tree variant (instanced) | ≤ 1.5k triangles (the pine ships 1,298; its far LOD `trees/pine-far.glb` 494, T-055) |
| Santa's office (cabin) | ≤ 8k triangles (T-055, 2026-11-19: the owner's limit for one raw model; ships 4,858 with the window cuts) |
| Sleigh | ≤ 8k triangles (T-055, 2026-11-19: the owner's limit for one raw model; ships 4,727) |
| Snowall pole (one since 2026-11-29, owner; was four, instanced) | ≤ 2k triangles (T-055, 2026-11-19: repeated, so kept tight; ships 1,431. 2026-11-29: its camera, 378 of them, is a part of its own that turns to follow Mary) |

**Measured (T-055, 2026-11-19):** with the full pine ring, the cabin, sleigh, poles, ground and drifts, all characters and the eight shipped reindeer: **100–120 draw calls and 445k–537k triangles** at seven play spots, 1280×720 on SwiftShader with `?perf` (before T-055: 96–103 draw calls, 234k triangles with grey-box trees). The full-detail pine everywhere measured 660k (no tree shadows) to 1.13M (all trees casting); sectors, a far LOD and shadows only where they land in the clearing bring it under budget (ADR 0011). The ground's path canvas is 1024 × 768 RGBA, about 4 MB of GPU memory with mipmaps, not counted by `pnpm check-assets` (it only sees GLBs).

**Measured (T-056, 2026-11-19):** with the shell model and the nine hangars' props: **73–89 draw calls and 534k–644k triangles** at thirteen play spots, 1280×720 on SwiftShader with `?perf`, the highest of five reads at each (the worst spot, in front of the route hangar at (0, 4.5), was 122 draw calls and 547k before T-056). The shell's 74k triangles in all are the largest addition; to stay under 650k, the shell, the two propellers and the beacon cast their shadows from low-poly stand-ins drawn only into the shadow map, and the dome, scroll, cloth and plaques cast none (ADR 0012). Headroom at the worst spot is 6k triangles. Phones not measured (T-061).

**Measured (T-057, 2026-11-20):** with the clay look (ACES, warm sun and sky fill, soft PCF shadows, the clay shader terms, glow halos) and Santa inside his office: **70–89 draw calls and 517k–637k triangles** at the same thirteen spots, full quality pinned, 1280×720 on SwiftShader with `?perf` (highest of five reads). The worst spot (0, 4.5) went from 643,578 triangles to 637,194, with draw calls unchanged at 89 (the before run read 90 there once): Santa casts no shadow while inside (−9.2k), which pays for the halos (+1 draw call, 6 triangles), the rounder harness rings and the rig caps. Headroom there is 13k. With soft effects off: 88 draw calls. Per spot in ADR 0013. Phones not measured (T-061).

**Measured (T-060, 2026-11-20):** the cold open and the takeoff with the camera paths, the tree lane, the particles, the shorter flight and Nova on the shared model: **at most 72 draw calls and 524,449 triangles** through the whole takeoff (highest at the cabin door; 60–61 and 441k–458k during the lift-off) and **73 draw calls and 527,894 triangles** from load to 22 s of the cold open (before Nova's model), full quality pinned, 1280×720 on SwiftShader with `?perf`, the overlay polled every 150 ms. **Worst play spot (0, 4.5): 89 draw calls, 644,062 triangles** (all solved: 91, 644,742; T-057: 89, 637,194). With Nova's model in the shadow pass it measured 650,930, over budget, so her shadow comes from her grey box on the shadow-only layer. The particles are one `Points` draw call and no triangles; soft effects off removes it and the halos and Nova's lamp glow. Skipped trees stay instances (scaled to nothing), so they still count. ADR 0010, ADR 0016. Phones not measured (T-061).

**Measured (T-062, 2026-11-20):** the game-feel pass (snowfall in play, footprints, snow puffs, glow over the fixed hangars' doors). **Worst play spot (0, 4.5): 92 draw calls, 644,130 triangles locked; 93 and 644,808 with all nine solved; 91 and 644,784 with all solved and soft effects off** (before: 90 / 644,064, 91 / 644,742, 89 / 644,058 locked). 1280×720, SwiftShader, `?perf`, quality pinned, highest of five reads. The footprints are one instanced mesh of 24 (+1 draw call, +48 triangles, kept with soft effects off); the snowfall and puffs share the takeoff's one `Points` draw (+1 draw call in play, no triangles); the hangar halos are 9 more instances in the halos' mesh (+18 triangles, no draw call). Instances count whether shown or not, so these reads are the worst case, walking included. Headroom at the worst spot: 5,192 triangles. **JS: 432,734 bytes gzip (422.6 KB), +1,313 bytes for the task.** Soft effects off drops the snowfall, puffs and hangar halos with the other halos. ADR 0018. Phones not measured (T-061).

**Measured (T-090, 2026-11-20):** the layout from the reference and the raised snow (ADR 0020). 1280×720, SwiftShader, `?perf`, quality pinned, highest of five reads, at 23 spots (the nine new door points and fourteen more).

- **New worst play spot, the route door (−0.19, 3.56):** **90 draw calls and 640,981 triangles locked; 90 and 641,335 with all nine solved; 88 and 641,311 with all solved and soft effects off.**
- **Old worst spot (0, 4.5):** 88 and 636,488 locked (before: 92 and 644,130; re-read before the change: 93 and 644,132).
- **All 23 spots:** 72–90 draw calls, 503,539–641,335 triangles.
- **The ground:** one mesh of 1,239 triangles (it was a 2-triangle plane), still one draw call, with no shadow cast. A draft of the turned layout on flat ground read 639,420 at the route door, before the last hangar moves.
- **Headroom:** 8,665 triangles at the worst spot.
- **Phones:** not measured (T-061).

**Measured (2026-11-29, owner's follow-ups):** one Snowall pole left, and its camera turning to follow Mary. 1280×720, SwiftShader, `?perf`, full quality pinned, the highest of five reads, all locked.

- **The route door (−0.19, 3.56):** 92 draw calls and 632,383 triangles. Before the camera it read 90 draw calls and the same triangles, with the three poles already removed.
- **Beside the pole (8.2, 5.2):** 82 draw calls and 556,861 triangles (80 before).
- **The camera's cost:** 2 draw calls, for the camera mesh and its shadow. It adds no triangles, since its 378 moved out of the body.
- **Headroom:** 17,617 triangles at the worst spot.

**Measured (T-092, 2026-12-01):** takeoff v2 (ADR 0022): the sleigh is turned 180°, the walks are pathed, and the team flies right to end over the north tree ring on a close-up of Santa, with a soft drop shadow. SwiftShader, `?perf`, full quality pinned. Stills were taken on a fake clock in 100 ms steps, with the overlay read at every step.

- **Whole takeoff:** at most **86 draw calls and 561,915 triangles** at 1280 × 720 and at 844 × 390.
- **Reduced motion:** **92 and 632,469** at 1280 × 720 (its wide stills over the clearing). That leaves 17.5k triangles of headroom.
- **The final close-up:** the last read was 66 and 438,807.
- **The drop shadow:** 1 draw call and 2 triangles, off with the soft effects.
- **Before (T-060):** at most 72 and 524,449.
- **Phones:** not measured (T-061).

**After the owner's wider harness rows (2026-12-01; `HARNESS_ROW` 2.3 m, the lead 12.2 m ahead, the flight retuned):**

- **1280 × 720:** at most 86 draw calls and 561,915 triangles.
- **844 × 390:** 90 and 598,477.
- **Reduced motion:** **96 and 639,755**, because its wider stills show more of the clearing. That leaves 10,245 triangles of headroom.
- **The final close-up:** 66 and 438,807.

**Measured (T-093, 2026-12-01):** dusk lighting (ADR 0023). The sun is lower (35°, same azimuth), so the same tree sectors cast into the clearing, and no draw call or triangle is added. 1280×720, SwiftShader, `?perf`, full quality pinned, the highest of five reads (the takeoff: every 100 ms step on a fake clock). The reads before and after the change match exactly:

- **The route door (−0.19, 3.56):** 94 draw calls and 621,941 triangles.
- **The cabin door:** 77 and 507,300.
- **The start (−20, −8):** 78 and 518,623.
- **Reduced-motion takeoff:** at most **96 and 637,159**, which leaves 12,841 triangles of headroom.
- **Takeoff:** at most 86 and 559,319. The final close-up reads 66 and 437,509.
- **Against the earlier lines:** these baselines, re-read on 2026-12-01 before the change, are below the T-092 and 2026-11-29 lines.
  - **The takeoff maxima:** 2,596 lower (639,755 with reduced motion), exactly two pines of 1,298. The close-up is one pine lower. That matches the ring tree (seed 28) removed after T-092.
  - **The route door:** 10,442 lower (632,383), with 94 draw calls against 92. That is not explained.
- **JS:** 433.1 KB gzip (432.9 before; a few constants and the drop shadow's outer crown edge).
- **Phones:** not measured (T-061).

**Measured (T-094, 2026-12-01):** texture edge padding (ADR 0024). Textures only: the same sizes and formats, and the same triangles and draw calls.

- **GLBs:** 2,523.5 → **2,415.3 KB**. All 15 textured GLBs shrank, by 3.6–12.0 KB each.
- **3D payload:** 3.02 → **2.92 MB** of 8 (GLBs 2.36 + decoders 0.56).
- **GPU textures:** about 11.0 MB of 64, unchanged.
- **JS:** 433.1 KB gzip, unchanged.

Per-asset budgets are machine-readable in `tools/asset-budgets.json` and checked in CI by `pnpm check-assets` (T-052): triangles per GLB, KTX2 textures at most **1024²** (proposed, T-052; the T-051 spike found 512–1024² enough at play distance), the time-to-playable payload applied to GLBs plus decoders, and an estimate of GPU texture memory (1 byte per texel plus mips).

## Download and load

| Item | Budget |
|---|---|
| JS | ≤ 600 KB gzip (raised from 430 KB by the owner, 2026-11-20, during T-062; the 10 s time-to-playable on fast 4G still applies and is measured in T-061/T-082. Raised from 420 KB by the owner, 2026-11-20, for the T-071 sound effects; earlier raised from 400 KB by the owner, 2026-11-18: the GLB loader with meshopt and KTX2 adds about 45 KB; T-052). T-057, 2026-11-20: 413.3 KB (was 411.7). T-058, 2026-11-20: 414.4 KB (the puzzle backdrops' URL table). T-059, 2026-11-20: 417.5 KB (sprite manifest, clay piece component, HUD icons, phone skin). T-060, 2026-11-20: 419.6 KB (camera paths, takeoff particles, Mary's buzz reaction, tree lane, Nova on the shared model with her lamp; 0.4 KB headroom left). T-071, 2026-11-20: 421.3 KB (431,421 bytes, +1.7 KB: the SFX renderer, 39 effect patches and their hooks; the `?debug=sfx` page is dev-only and not shipped; ADR 0017). T-080, 2026-11-20: 425.3 KB (+2.7 KB from 422.6: keyboard play for the nine puzzles, the shared focus trap, the keys hint and the chat's live line; ADR 0019). T-090, 2026-11-20: 429.1 KB (+3.8 KB: the ground height function and mesh builder, hangar frames, routed reindeer trots; ADR 0020). T-091, 2026-12-01: 431.2 KB (441,542 bytes, +1,378 B from 429.8 KB measured before the task: the intro card, its state machine and the cold-open split; ADR 0021). T-092, 2026-12-01: 432.9 KB (+1.7 KB: the walk planner, the flight curve, the close-up keys and the drop shadow; ADR 0022). T-093, 2026-12-01: 433.1 KB (dusk lighting constants and the drop shadow's outer crown edge; ADR 0023) |
| Time-to-playable payload | ≤ 8 MB |
| Puzzle backdrop, AVIF at 1280w | ≤ 300 KB each (T-058, 2026-11-20: ships 29.7–46.8 KB at AVIF quality 60) |
| Clay sprites, all | ≤ 400 KB (T-059, 2026-11-20: 62 WebP sprites ship 210 KB; a puzzle loads 3–72 KB of them when it opens) |
| Self-hosted fonts, all | ≤ 120 KB (T-059, 2026-11-20: Nunito 400/700/800, Latin + Cyrillic woff2, 72.8 KB; an English page fetched 57.5 KB: Latin and the Cyrillic 700 for the language picker's "Русский") |
| Total, including all music | ≤ 35 MB |
| Time to playable, desktop broadband | ≤ 5 s |
| Time to playable, fast 4G | ≤ 10 s. Since 2026-12-01 (owner, ADR 0021 and ADR 0027): the intro card up with its button clickable; the forest ready behind it (every model loaded and every shader compiled) is logged by `boot.spec` and held to ≤ 30 s. Measured on 2 workers (Chromium, SwiftShader): card 3.9 s, forest 8.3 s |

**Puzzle backdrops (T-058, 2026-11-20):** nine hangar interiors, each AVIF and WebP at 1280w and 2560w (36 files, 2.42 MB in `public/assets/backdrops/`). A browser fetches one file per puzzle it opens, after the forest is playable, so they are outside the time-to-playable payload; all nine come to 0.34 MB at AVIF 1280w and 0.77 MB at AVIF 2560w. `pnpm backdrops` fails if an AVIF at 1280w is over budget, and `pnpm check-assets` checks the committed files (`backdropAvif1280KB` in `tools/asset-budgets.json`).

**Puzzle sprites, fonts and icons (T-059, 2026-11-20):** clay puzzle pieces and chat avatars, 62 WebP files (210 KB) in `public/assets/sprites/`, rendered by `pnpm sprites`; Nunito in `public/assets/fonts/` (72.8 KB, `pnpm fonts`); app icons in `public/icons/` (4 PNG, 156 KB) and `public/og-image.jpg` (109.5 KB). None is in the time-to-playable payload: sprites load with their puzzle or the phone, fonts with `font-display: swap`, icons only when a browser or crawler asks. `pnpm check-assets` checks them (`spritesKB`, `fontsKB` in `tools/asset-budgets.json`). ADR 0015.

Note (T-001): three.js + React Three Fiber + React already take about 304 KB gzip of the 400 KB JS budget. `pnpm check-size` sums **all** JS chunks, so code-splitting does not help it.

**Decided (owner, T-052, 2026-11-18):** the GLB loader is not imported by the game yet, so today's JS total is 355.7 KB gzip. Measured with a throwaway import: `GLTFLoader` +13.0 KB, meshopt decoder +7.3 KB, `KTX2Loader` about +23 KB, for 400.6 KB in all. Vite used to emit a second copy of the Basis transcoder from `KTX2Loader`'s default path (14.7 KB more JS); `vite.config.ts` now stops that, and the game loads only `public/decoders/basis/`. The JS budget is raised to 420 KB to fit the loader. The self-hosted transcoder JS (`dist/decoders/`) is not counted by `pnpm check-size`.

**Open for the owner (spike, 2026-11-18):** adding `@react-three/postprocessing` (N8AO + SMAA + Vignette) and drei helpers (`Instances`, `ContactShadows`, `Html`) measured **481 KB gzip**, 81 KB over budget. The grey-box MVP uses no post-processing and avoids drei. Before T-057 adds a clay post stack, decide: raise the JS budget, or get the clay look from materials and baked lighting only.

**Decided (owner, 2026-11-20):** no post-processing library; the clay look comes from tone mapping, lights, a shared shader edit and glow sprites (ADR 0013). `@react-three/postprocessing` stays in `package.json`, unused.

## Reference devices (proposed)

| Device | Browser | Status |
|---|---|---|
| iPhone 12-class | iOS Safari 17+ | unconfirmed |
| Pixel 6-class | Android Chrome | unconfirmed |
| 2020 MacBook Air | latest Safari / Chrome | unconfirmed |
| Mid Windows laptop, integrated graphics | latest Chrome / Edge | unconfirmed |

## Browser matrix

Latest two versions of Chrome, Edge, Firefox and Safari; iOS Safari 17+; current Android Chrome.
