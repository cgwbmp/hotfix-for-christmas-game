# T-056 Hangars: exteriors and interiors

Phase: 3 · Depends on: T-052 · Spec: "The world", "The nine puzzles", "Look" · Reference: `references/world.jpeg`

## Goal
Nine hangars that read instantly as their sleigh system from above, plus the interior sets used for the puzzle backdrops.

## Do
- **One shared hangar shell:** red arched shed with cream and gold bands and an arched double door. Generated once and reused nine times (instancing or shared geometry).
- **Nine roof props** (the system marker), per the T-010 mapping: propellers, scroll, shimmering cloth, roof hatch with side control box, globe by the door, orange pipes, glass dome, satellite dish, beacon tower.
- **Navigation beacon:** the reference shows a glowing red light, which echoes the red-nosed reindeer that Nova replaced. Recommended: a gold star lamp on the tower, matching Nova's star-tipped antlers. Owner decided (2026-11-19): the red light, as in the reference.
- **Plaque** (T-013): one clay sign board, mounted above the hangar door or on a short post, with two icon faces (`!` and check) on one model, so the flip in T-029 just rotates it.
- **Budget (owner, 2026-11-19):** exteriors only, up to 216 credits for the 8 remaining roof props. Shell and stabilizers propellers are reused from T-051. Each prop goes image-to-3d straight from a crop of `references/world.jpeg` (about 15 credits), with no image-to-image step. Where a prop overlaps the shell, the shell is erased from the crop locally first. Any image-to-image fallback needs the owner's approval. The plaque is built in code. Later owner decisions (2026-11-19):
  - **Scroll and control box:** image-to-image first.
  - **Globe and dish:** shipped with local fixes. The globe's stand is tinted toward tan. The dish loses its ragged plate and its mound is tinted grey.
  - **Scroll:** shipped with the crossing arm cut away.
  - **Glass dome:** shape only; the game gives it a glass material and a gold lip.
  - **Built in code:** the engine's orange pipes, the stealth cloth (with a shimmer material) and the filter's roof hatch. Interior sets are deferred to T-058 with their own budget.
- **Interior sets**, only for the backdrops (T-058), never walked into: one small set per hangar that matches its system (engine bay, stabilizer rig, gift conveyor, cloak generator, route map table, sorting machine, weather shield coils, comms desk, navigation console), inside the shell's interior. Keep them out of the play scene's budget: load them only in the capture route.

## Acceptance
- [ ] The owner can name each hangar's system from a play-camera screenshot without labels.
- [ ] Shell and roof props within the per-prop budget in T-006.
