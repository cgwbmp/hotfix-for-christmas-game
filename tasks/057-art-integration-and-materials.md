# T-057 Art integration, materials and lighting

Phase: 3 · Depends on: T-053, T-054, T-055, T-056 · Spec: "Look", "Comfort and access"

## Goal
Everything together looks like one handmade clay set and runs within budget.

## Do
- Shared clay material tuning (roughness high, subtle subsurface-like wrap lighting, soft rim), applied consistently regardless of Meshy texture variance.
- Lighting pass (outdoor winter daylight, as in the reference): warm key, cool sky fill, soft shadows (PCSS or baked contact shadows); post: AO, gentle bloom on lights, tone mapping (ACES/AgX), colour grading toward the palette. All behind the adaptive quality hook (T-006).
- Plaques on real hangars: readable from the play camera on a phone; check that `!` and the check read in greyscale (colour-blind check).
- Remove all placeholders.

## Acceptance
- [ ] Budgets met on reference devices (measured in T-061).
- [ ] Greyscale screenshot: unsolved vs solved plaques distinguishable.
