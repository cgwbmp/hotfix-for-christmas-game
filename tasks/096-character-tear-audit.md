# T-096 Character tear audit

Phase: 3 · Depends on: T-053, T-054, T-057, T-095 · Spec: "Animation style"

## Goal

The owner's request (2026-12-01, verbatim): "recheck characters for torns, use blender if need". Audit Mary, Santa, Pip and the shared reindeer (with Nova's torch and blur) for torn geometry or textures in every pose, and fix what shows.

## Do

- **Renders:** every key of every clip in `src/world/poses/` on magenta, from every side and from above at the play camera's pitch, plus the game's own distances. Detect gaps, open cuts and back faces automatically, then look at every flagged frame.
- **Fixes:** in the pipeline only (rig profiles, cuts, pivots, pose angles), with tests. Respect the owner's doll limits for Mary and the approved poses for Santa and Pip; a fix that changes a pose's look goes to the owner instead.
- **Rebuild:** only the fixed GLBs change. Mary, Santa and Pip each ≤ 15k triangles; the reindeer ≤ 8k.
- **Images, docs:** `docs/art/tear-audit/`; ADR 0026.
- **Rules:**
  - Raw files in `assets-src/` stay untouched.
  - No e2e (the owner defers e2e to T-089).

## Acceptance

- [x] **Audit:** every key of every clip, plus the held poses, rendered on magenta from 12 views; joint close-ups; game-camera frames at 28, 17.4, 11.5, 9.5, 8.4 and 6 m; in-game stills.
  - **Detector:** back faces, exposed caps, enclosed background and slits between parts. It catches all three known tears (Mary's hips before T-095, her head tipped back, the level-sole ankle).
  - **Measurements:** hands, legs and heads by winding number; the reindeer's open piece ends.
- [x] **Fix: Pip's tunic wings.** His arm part took the tunic's sides (out to 0.18 m from the arm's line) as wings with the arms up or forward (jump, worry, walk), visible at the 17.4 m takeoff door shot.
  - **Change:** `armRadius: 0.1` in `PIP_RIG`, between his gold cuff (0.093 m) and the wings.
  - **Rebuild:** only `pip.glb` changed, 9,046 → 9,069 triangles; the other 16 GLBs are byte-identical.
- [x] **Tests:** `rig.test.ts`, "shipped character rigs in every pose", on the committed GLBs posed by `createPoser`:
  - arm reach per character, and Pip's radius between cuff and wings;
  - no body surface above a hem riding a leg;
  - each cut's widest opening across every key, bounded at today's value (catches both known tears);
  - the reindeer's open piece ends across every key.
  
  `poses.test.ts`: every pose the game can show is one the audit checks.
- [x] **Leftovers:** listed in ADR 0026, with where each is seen. None shows at the play camera:
  - Mary: hood rim at the nape when she looks down, left hand against the satchel, cap ledges under the hem;
  - Santa: armpit and coat-hem wedges;
  - Pip: neck slit;
  - the reindeer: two open edges from Meshy.
- [x] **Images:** `docs/art/tear-audit/`.
- [x] **Checks:** `pnpm check`, `pnpm assets`, `pnpm check-assets`, `pnpm build` and `pnpm check-size`.
- [x] **Docs:** ADR 0026 (proposed); dated lines in ADRs 0009, 0010 and 0025; `docs/budgets.md`.

## Open for the owner

1. **Mary's left hand and the satchel:** keep, widen her stance (44° out), or swing the left arm back only?
2. **Santa's walk:** keep (hidden at every game camera), or carry the stride at the knee (a different waddle)?
3. **Pip's neck slit:** keep, or tilt his head less in worry and the crouch?
