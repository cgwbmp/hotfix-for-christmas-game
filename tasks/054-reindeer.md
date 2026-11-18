# T-054 Nine reindeer

Phase: 3 · Depends on: T-052 · Spec: "Cast", "Look"

## Goal
Nine distinguishable reindeer in locked harnesses, cheaply.

## Do
- **Paper-doll rig:** the Meshy skill documents rigging for humanoids/bipeds only, and the SPEC animation style wants rigid parts anyway. Build each reindeer from separate rigid parts (body, head, four legs, tail, antlers) parented at hinge pivots, and animate them with key poses on the stepped clock (T-011). Split one generated model into parts, or generate the parts separately, whichever T-051 shows keeps the style. Do not spend credits trying to auto-rig quadrupeds.
- One base reindeer model; per-reindeer variation by retexture or material tint + one accessory each (bell, scarf, goggles…), defined in `stations.ts` data. The lead reindeer, Nova, gets her own design brief (T-008, T-050): star-tipped antlers that glow softly once she is freed; no red or glowing nose. While locked she wears Snowall's "privacy" pixel-blur over its face and a blacked-out nameplate, both removed at the reveal (T-030); build the blur as a camera-facing quad with a pixelation shader, not a texture.
- Harness as a separate part, so it can sit stiff while locked and loosen after the solve.
- Poses: idle (2 poses: head up/down), locked (stiff, head low), happy hop on solve (3 poses), trot to the sleigh for the takeoff (4 poses).

## Acceptance
- [ ] All nine distinguishable from the play camera without relying on colour alone (accessory shapes).
- [ ] Within per-reindeer budget; instancing or shared geometry used.
