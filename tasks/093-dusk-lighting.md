# T-093 Dusk lighting: a cosy winter sunset

Phase: 3 · Depends on: T-057, T-062, T-092 · Spec: "Look"

## Goal

The owner's request (2026-12-01, verbatim): "lets make lights more cozy, sunset/dusk".

## Do

- **The light:** a low, warm golden-to-rose sun with longer soft shadows, and a cool blue-violet sky fill. The mood is warmer and slightly darker, and the background is tinted to dusk.
- **Keep:** the clay look. Do not make it dark or murky. No post-processing library (ADR 0013).
- **The lit things glow more:** the cabin windows, the solved doors, the beacon, Nova's torch and the takeoff sparkles. Use the existing halos, with no bloom pass.
- **Readable:**
  - the props tell the systems apart;
  - the plaques are distinguishable, in greyscale too;
  - the characters read at 844×390;
  - the snow stays snow;
  - the paths stay visible.
- **Sun direction:** if it changes, re-check the `SUN_POSITION` users: the tree shadow sectors (ADR 0011) and the flight shadow (ADR 0022).
- **Budgets:** triangles ≤ 650k and draw calls ≤ 150, measured with `?perf` at the route door, the cabin, the start and the reduced-motion takeoff. JS ≤ 600 KB.
- **Stills:** before and after, in `docs/art/dusk/`.
- **Docs:** ADR 0023, a dated line in ADR 0013, and `docs/budgets.md`.
- **No e2e** (the owner defers e2e to T-089).

## Acceptance

- [x] **Sun:** `#ffd690` at 2.4, 35° up (`SUN_POSITION` (−21, 21, 21), same azimuth).
- [x] **Sky fill:** `#9aa6dc` / `#e8c7b0` at 1.0.
- [x] **Background:** `#b9adc4`.
- [x] **Unchanged:** ACES at exposure 1.2, the clay grade and the shadow settings.
- [x] **Sprites:** the capture page keeps the daylight set (`STUDIO_LIGHTS`).
- [x] **Brighter halos:** the beacon, the cabin windows (also wider) and the solved doors (same size), plus Nova's torch glow. Santa's lamplight goes to 0.4, and the takeoff sparkles to `#ffd98a`.
- [x] **Plaques in greyscale at 844×390:** the "!" faces read at luma 132–157 and the check faces at 55–73.
- [x] **Snow:** cream in the sun (212,198,184) and lavender in the shade (144,136,150).
- [x] **Paths:** tan on cream, with more contrast than before.
- [x] **Budgets:** unchanged, every read identical before and after:
  - the route door: 94 draw calls and 621,941 triangles;
  - the cabin: 77 and 507,300;
  - the start: 78 and 518,623;
  - the reduced-motion takeoff: 96 and 637,159;
  - the takeoff: 86 and 559,319;
  - JS: 433.1 KB.
- [x] **Soft effects off:** still drops the halos and halves the shadow map.
- [x] **Reduced motion:** nothing new animates.
- [x] **Checks:** `pnpm check` (450 tests; new: the sun's elevation floor, and the drop shadow on the ground past the crowns), `pnpm build`, `pnpm check-size`, `pnpm check-assets`.
- [x] **Docs:** ADR 0023 (proposed), the ADR 0013 line and `docs/budgets.md`. The stills are in `docs/art/dusk/`.
- [x] **Owner (2026-12-01):** approved the look and answered ADR 0023's questions.
- [x] **The flight-shadow disc** lies on the ground past the outer crowns, as the real shadow does (`crownsOuter()` in `cutscene.ts`, with a unit test). The 12.5 s, 13.5 s and final close-up stills were re-taken.
