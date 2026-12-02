# T-092 Takeoff v2: the sleigh turned 180°, collision-free walks, flight to the right and a close-up on Santa

Phase: 3 · Depends on: T-060, T-090 · Spec: "How a session goes" step 8

## Goal

The owner's request (2026-12-01, verbatim): "lets improve the win animation / turn sleigh 180, so all animation also / make sure deers and santa not collision (go trough) with any object on the way to sleigh / santa in slaigh movo to right and finish zoomming on him in the sky".

## Do

- **Turn the sleigh:** turn it 180° (`SLEIGH.rot` + π), together with everything that hangs off its heading: the harness slots, Santa's facing aboard, the lift-off direction and its collider.
- **Free ground:**
  - Every harness slot must be on free ground. Adjust the team only if a slot collides.
  - `START` must stay free beside the sleigh, and the cold-open close-up must still frame well.
- **Walks:** compute the reindeer and Santa walks on the walk grid (`buildGrid`, `shortestFrom`), with radii that fit their bodies, smoothed and timed within the existing beats.
  - Nothing walks through a hangar, the cabin, the ground props, the pole, the reindeer spots, the sleigh, the drifts or the trees.
  - No two reindeer pass through each other.
  - Keep the stepped trot and the approved 3.5 s cut.
- **Flight:** after lift-off the team flies to screen-right (+x) and climbs over the trees.
- **Final shot:** the cutscene ends on a close-up of Santa in the sleigh in the sky. Total time 15 s ± 1 s. Reduced motion ends on a still close-up.
- **Tree lane:** recompute it for the new flight.
- **Tests:**
  - Walk clearances and reindeer separation.
  - Slots on free ground.
  - The flight heading right.
  - The final framing at 16:9 and 844 × 390, with and without reduced motion.
- **Budgets and stills:** budgets with `?perf`. Stills in `docs/art/takeoff-v2/`.
- **Docs:** ADR 0022, with dated lines in ADRs 0011, 0016 and 0020, and `docs/budgets.md`.
- **No e2e:** list the re-checks for T-089 instead.

## Acceptance

- [x] `SLEIGH.rot` is 3π/4, and the team stands ahead of the runner curls in the clearing. No slot adjustment was needed. `START` moved to (−20, −8).
- [x] The walks are planned on the walk grid, pulled taut, with waits and a turn in the slot. Tests sample them every 1/48 s, and they keep clear of every collider by their radius and of each other (ADR 0022).
- [x] The team turns to fly +x and ends 15 m up over the north tree ring. The last frame is a close-up on Santa with only forest below him, and no building in the frame, tested at both sizes and in both motion modes. A soft drop shadow follows the sleigh in the air.
- [x] On the wall clock, approve to `ended` takes 15.006–15.017 s, with the ending card.
- [x] `pnpm check`, `pnpm build`, `pnpm check-size` (432.9 KB), `pnpm check-assets`. After the wider harness rows (2.3 m), at most 96 draw calls and 639,755 triangles (reduced motion, 1280 × 720), 90 and 598,477 at 844 × 390, and 86 and 561,915 at 1280 × 720.
- [x] The owner approved on 2026-12-01: the turn in the slots, boarding from the far side and `START` accepted, and the ending moved over the forest with a drop shadow (ADR 0022).
- [ ] T-089 re-checks the e2e items listed there.
