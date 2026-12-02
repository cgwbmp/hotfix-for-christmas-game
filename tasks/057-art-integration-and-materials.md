# T-057 Art integration, materials and lighting

Phase: 3 · Depends on: T-053, T-054, T-055, T-056 · Spec: "Look", "Comfort and access"

## Goal
Everything together looks like one handmade clay set and runs within budget.

## Do
- Shared clay material tuning (roughness high, subtle subsurface-like wrap lighting, soft rim), applied consistently regardless of Meshy texture variance.
- Lighting pass (outdoor winter daylight, as in the reference): warm key, cool sky fill, soft shadows (PCSS or baked contact shadows); post: AO, gentle bloom on lights, tone mapping (ACES/AgX), colour grading toward the palette. All behind the adaptive quality hook (T-006).
- Plaques on real hangars: readable from the play camera on a phone; check that `!` and the check read in greyscale (colour-blind check).
- Remove all placeholders.
- Character rig leftovers from T-053 (ADR 0009, owner 2026-11-19): Santa's raised-shoulder shards in wave and knock, Pip's small gold shoulder shards, Mary's hood rim lifting when she looks down. Free local rig work in `tools/assets/rig.ts`; no paid calls.
- Hangar leftovers from T-056 (ADR 0012, owner 2026-11-19): the shell's gold bands render orange-gold; the stealth cloth is greener and less sparkly than the reference; the beacon lamp has no glow halo (bloom); the scroll's writing is blurry; the hangar labels overlap the plaque's lower edge.
- Forest leftovers from T-055 (ADR 0011, owner 2026-11-19): Santa inside his office behind a window, lit by the warm glow (owner: "we add santa inside later and light"); the cabin roof renders tan, not cream; low path contrast against the snow; the far pines look flatter than the near ones.

## Acceptance
- [ ] Budgets met on reference devices (measured in T-061). Not yet: phones are T-061's. On SwiftShader at 1280×720: 70–89 draw calls (≤ 150), 517k–637k triangles (≤ 650k), JS 413.3 KB gzip (≤ 420); ADR 0013.
- [x] Greyscale screenshot: unsolved vs solved plaques distinguishable (`docs/art/t057/after-plaques-greyscale-844x390.png`, phone 844×390 play view: light "!" faces against dark check faces).

## Report (2026-11-20)
- Owner decisions applied: no post-processing library (the look is built from tone mapping, lights, one shared clay shader edit and glow halos); hangar labels removed; Nova unchanged; Santa inside.
- Done: see ADR 0013 and the T-057 row in `TASKS.md`. Images are in `docs/art/t057/`.
- Not done: the scroll's writing (no cheap local fix; 1024² was no sharper). The far pines (the gap to the near rows is not in the colour bake; ADR 0013). AO and bloom: there is no post pass, by decision. The bands' satin sheen needs a separate material and one more draw call.
- Removed placeholders: the hangar labels (T-010). Kept on purpose: Nova's grey box (T-008), the grey-box stand-ins shown while a model loads or fails, the code-built Snowall door screens (story, ADR 0011), the harness ring (owner, ADR 0010; rounded), and the puzzle and interior placeholders (T-058, T-059).
- e2e: none run (owner: skip until T-089). No spec depended on the hangar labels, so none was touched.
