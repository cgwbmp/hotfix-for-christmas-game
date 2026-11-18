# T-055 Forest environment

Phase: 3 · Depends on: T-052 · Spec: "The world", "Look" · Reference: `references/world.jpeg`

## Goal
The sleigh forest's ground, trees and big set pieces in clay style, matching the reference.

## Do
- Snowy ground with cream paths (one mesh or a decal/texture on the ground, not many pieces); soft snow drifts.
- 2–3 clay pine tree variants, instanced for the ring; use LODs or impostors for the outer trees if budgets demand.
- Santa's office: log cabin with a snowy roof, chimney, lit windows (Santa visible through one), green door, "Santa's Office" sign as an i18n texture or a separate text mesh so it can show Russian.
- The sleigh (hero asset, also used in the takeoff cutscene).
- Snowall screens and cameras on poles and above hangar doors.
- Layout stays the approved grey-box (T-042); swap pieces in, don't redesign.
- Baked ambient occlusion or a lightmap if it fits budgets; otherwise N8AO/SSAO post (T-057).

## Acceptance
- [ ] Draw calls and triangles within T-006 budgets with all characters and the full tree ring present.
- [ ] Play-camera screenshot reads as the reference (owner check).
