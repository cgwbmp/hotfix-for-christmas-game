# T-054 Nine reindeer

Phase: 3 · Depends on: T-052 · Spec: "Cast", "Look"

## Goal
Nine distinguishable reindeer in locked harnesses, cheaply.

## Do
- **Paper-doll rig:** the Meshy skill documents rigging for humanoids/bipeds only, and the SPEC animation style wants rigid parts anyway. Build each reindeer from separate rigid parts (body, head, four legs, tail, antlers) parented at hinge pivots, and animate them with key poses on the stepped clock (T-011). Split one generated model into parts, or generate the parts separately, whichever T-051 shows keeps the style. Do not spend credits trying to auto-rig quadrupeds.
- One base reindeer model; the same model for all eight, with no accessories or per-reindeer variation (owner, 2026-11-19). The lead reindeer, Nova, gets her own design brief (T-008, T-050): star-tipped antlers that glow softly once she is freed; no red or glowing nose. While locked she wears Snowall's "privacy" pixel-blur over its face and a blacked-out nameplate, both removed at the reveal (T-030); build the blur as a camera-facing quad with a pixelation shader, not a texture.
- Harness as a separate part, so it can sit stiff while locked and loosen after the solve.
- Poses: idle (2 poses: head up/down), locked (stiff, head low), happy hop on solve (3 poses), trot to the sleigh for the takeoff (4 poses).

## Notes
- **Nova on the shared model (owner, 2026-11-20, while T-008 is still open):** the herd's model with a glowing yellow lamp on her forehead, her gold star tips and the privacy blur on her head until navigation is solved; reveal and redacted name unchanged; grey box kept as the fallback and as her shadow stand-in. Done in T-060 (ADR 0010 update, ADR 0016; stills `docs/art/t060/nova-*.png`).

## Acceptance
- [ ] ~~All nine distinguishable from the play camera without relying on colour alone (accessory shapes).~~ Dropped by the owner 2026-11-19: one shared model; nameplates tell them apart.
- [ ] Within per-reindeer budget; instancing or shared geometry used.
