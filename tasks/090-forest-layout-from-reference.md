# T-090 Forest layout from the reference, and raised snow

Phase: 3 · Depends on: T-055, T-056, T-057, T-060, T-062 · Spec: "The world"

## Goal

The owner's request (2026-11-20): "can you change positions of hangars, like in reference image, different angels, not all strait / also can you make snow higher level then walking paths like in reference?"

## Owner's choices

- **Hangars:** match `references/world.jpeg`. Move them to its positions and give them its varied angles.
- **Snow:** walkable raised snow, about 15–20 cm above the cream paths, with soft rounded edges. Mary's height follows the ground; gameplay is unchanged.

## Do

- **Layout:**
  - Put each hangar where the reference has it, turned by a per-hangar `rot`.
  - Turn everything that belongs to a hangar with it: door, door zone, reindeer spot, plaque, door screen, ground props and their colliders, halos and shadow stand-ins.
  - Reshape `PATHS`. Move the Snowall poles and `START` only as needed.
  - Keep the cabin, the sleigh, `SLEIGH.rot` and the harness slots.
- **Raised snow:**
  - Add `groundHeight(x, z)`: paths at 0, snow at +0.15 to 0.2 m, a smooth shoulder 0.4–0.6 m wide.
  - Stand the set on the snow. Have the characters, footprints, puffs and poles follow the ground.
  - Keep the T-057 path colours.
  - Unit-test the height function.
- **Constraints:** keep every layout, camera-path and cutscene test passing.
- **Budgets:** stay within ≤ 650k triangles, ≤ 150 draw calls and ≤ 600 KB gzip of JS. If the snow does not fit, stop and report.
- **Docs and stills:**
  - Write ADR 0020, with a dated line in ADRs 0011, 0012 and 0016, and update `docs/budgets.md`.
  - Take stills in `docs/art/layout-2026-11-20/`.
- **No e2e:** deferred to T-089.

## Acceptance

- [x] The hangars are at the reference's positions and turns, and everything that belongs to them turns with them. ADR 0020 has the table.
- [x] Raised snow follows `groundHeight`. It is unit-tested for paths at 0, continuity, maximum slope, set pieces on the snow, and the mesh's coverage.
- [x] `pnpm check` is green. The walk-time, door-zone, pocket, tree, drift and framing tests pass, and some are stricter: every collider pair and the clearing's edge, plaques framed, trots clear of hangars, and the e2e helper's grid.
- [x] Within budget on SwiftShader at 1280 × 720 (ADR 0020, `docs/budgets.md`). **Unconfirmed on phones** (T-061).
- [ ] The owner approves the look (ADR 0020, "Open for the owner").
- [ ] T-089 re-checks the e2e items listed in ADR 0020.
