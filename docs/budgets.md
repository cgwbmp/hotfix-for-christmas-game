# Performance budgets

Status: **proposed** (T-006, 2026-11-18). The owner may adjust any number; record changes here with the date.

Measure with the dev perf overlay (`?perf` on a dev build) and the Playwright load test (T-032). A device that could not be measured is listed as **unconfirmed**, never assumed to pass.

## Frame rate

| Target | Budget |
|---|---|
| Desktop, integrated GPU, 1080p | 60 fps |
| Reference phones | ≥ 30 fps, target 60 |

Adaptive quality: when the average frame rate stays below **45 fps for 3 s**, the game first lowers the device pixel ratio, then turns off post-processing. Each step is logged in the perf overlay. DPR is capped at **2** (1.5 on phones under load).

## Scene (forest, with the full instanced tree ring)

| Item | Budget |
|---|---|
| Draw calls | ≤ 150 |
| Triangles on screen | ≤ 300k |
| GPU texture memory | ≤ 64 MB (KTX2/Basis) |
| Per character (Mary, Santa, Pip) | ≤ 15k triangles |
| Per reindeer | ≤ 8k triangles |
| Shared hangar shell | ≤ 10k triangles |
| Per roof prop | ≤ 5k triangles |
| Tree variant (instanced) | ≤ 1.5k triangles |

Per-asset triangle budgets are machine-readable in `tools/asset-budgets.json`, checked by `pnpm check-assets` (T-052 fills in the GLB checks).

## Download and load

| Item | Budget |
|---|---|
| JS | ≤ 400 KB gzip |
| Time-to-playable payload | ≤ 8 MB |
| Total, including all music | ≤ 35 MB |
| Time to playable, desktop broadband | ≤ 5 s |
| Time to playable, fast 4G | ≤ 10 s |

Note (T-001): three.js + React Three Fiber + React already take about 304 KB gzip of the 400 KB JS budget. `pnpm check-size` sums **all** JS chunks, so code-splitting does not help it.

**Open for the owner (spike, 2026-11-18):** adding `@react-three/postprocessing` (N8AO + SMAA + Vignette) and drei helpers (`Instances`, `ContactShadows`, `Html`) measured **481 KB gzip**, 81 KB over budget. The grey-box MVP uses no post-processing and avoids drei. Before T-057 adds a clay post stack, decide: raise the JS budget, or get the clay look from materials and baked lighting only.

## Reference devices (proposed)

| Device | Browser | Status |
|---|---|---|
| iPhone 12-class | iOS Safari 17+ | unconfirmed |
| Pixel 6-class | Android Chrome | unconfirmed |
| 2020 MacBook Air | latest Safari / Chrome | unconfirmed |
| Mid Windows laptop, integrated graphics | latest Chrome / Edge | unconfirmed |

## Browser matrix

Latest two versions of Chrome, Edge, Firefox and Safari; iOS Safari 17+; current Android Chrome.
