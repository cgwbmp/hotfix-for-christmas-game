# T-010 Forest grey-box scene

Phase: 1 MVP · Depends on: T-005, T-006 · Spec: "The world", "Look" · Reference: `references/world.jpeg`

## Goal
A walkable placeholder sleigh forest with the final layout, so gameplay can be judged before any art.

## Do
- Layout in `src/world/layout.ts` (data, not hard-coded meshes), following `references/world.jpeg`:
  - A snowy clearing ringed by pine trees. The tree ring is the boundary; Mary cannot walk into the trees.
  - Cream paths joining all hangars, Santa's office and the sleigh.
  - Nine hangars, each with its door, its reindeer beside the door, and a door trigger zone. Proposed system per hangar, from the roof props in the reference (owner confirms at T-042):

    | Position in reference | Roof prop | Station id |
    |---|---|---|
    | top row, left | propellers | `stabilizers` |
    | top row, middle | scroll | `gift-list` |
    | top row, right | shimmering cloth | `stealth` |
    | middle, left | roof hatch + control box at the side | `filter` |
    | centre | globe by the door | `route` |
    | bottom row, left | orange pipes | `engine` |
    | bottom row, middle-left | glass dome | `weather` |
    | bottom row, middle-right | satellite dish | `comms` |
    | bottom row, right | beacon tower | `navigation` |

  - Santa's office: a log cabin at the top-right end, with windows Santa is visible through, and a door (finale target).
  - The sleigh: parked at the top-left end, where a path leaves the clearing. Mary starts here (cold open and returning players).
- Size so walking between any two hangars takes < 10 s at the player speed from T-011; assert with a unit test over the layout data.
- Placeholders: hangars as red half-cylinders with a door arch and a simple roof-prop silhouette (box, cylinder, sphere) so each reads differently from above; trees as instanced green cones; the cabin as a brown box with a white roof; the sleigh as a red box on runners; reindeer as simple capsule+box shapes; Santa as a red capsule behind a cabin window; Pip as a small green capsule pacing near the cabin door; Snowall as flat "screen" quads with a smiley on poles and above hangar doors. Floating text labels with the hangar name via i18n. The `navigation` reindeer's nameplate shows a black redaction bar and a pixel-blur "privacy" quad over its face until solved (see T-008).
- Trees must be instanced (one draw call per tree type); the ring has many trees.
- Lighting baseline: outdoor winter daylight, one hemisphere + one directional light with soft shadows; palette tokens (red, evergreen, cream, gold) in `src/world/palette.ts`.
- Top-down follow camera (angled ~55–65°), smooth damping, clamped so it never shows beyond the outer trees.
- Hangar state is shown only by the plaques (T-013); hangars keep their normal colours.

## Out of scope
Final models (T-055, T-056).

## Acceptance
- [ ] Within the T-006 budgets on the perf overlay, with the full tree ring.
- [ ] Layout test proves max walk time between any two hangars < 10 s.
- [ ] Every hangar door is reachable along the paths; none hidden behind the cabin, the sleigh or trees from the play camera.
- [ ] Screenshot of the grey-box from the reference's angle, next to `references/world.jpeg`, in the PR.
