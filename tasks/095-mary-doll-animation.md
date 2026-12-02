# T-095 Mary's doll animation

Phase: 3 · Depends on: T-053, T-057, T-060, T-062 · Spec: "Animation style"

## Goal

The owner's request (2026-12-01, verbatim): "lets fix mary animation / I want small doll movements / calm pos: right hand above the bag / moving/running: legs move 15-20' bending 5' max, arms 10-25' no bending / chat pos: only one hand up, other down / use blender if needed, make sure no torn textures/model"

## Do

- **Poses** in `src/world/poses/mary.ts`, as pure data on the stepped clock:
  - **Calm:** the right hand rests above the satchel, the left arm hangs, with a tiny breath and a glance.
  - **Walk:** hips swing 15–20°, knees bend at most 5°, arms swing 10–25° with the elbows at rest. The contact keys and `MARY_WALK_STEP` stay.
  - **Phone:** one hand up, the other arm down. `MARY_BUZZ` ends that way.
- **Tests:** unit tests for the owner's limits over every key of every Mary clip.
- **Tears:** no torn faces or gaps at any joint in any key. Fix the rig in the pipeline if needed: only `mary.glb` may change.
- **Images:** pose sheets before and after, joint close-ups, game stills at 28 m and 11.5 m, and a walk strip, in `docs/art/mary-anim/`.
- **Rules:**
  - Raw files in `assets-src/` stay untouched.
  - No e2e (the owner defers e2e to T-089).

## Acceptance

- [x] **Joints:** the rig already had all of them: torso, head, shoulder, elbow, wrist, hip, knee and ankle. No joint was added.
- [x] **Rig fix:** the old hip cut through the hip joints swung the hoodie's bottom band with the thighs as red shards.
  - **Fix:** Mary gets `hemY: 0.55`, a level cut under the hoodie hem (measured at 0.556–0.587 m).
  - **Test:** `rig.test.ts` has a hem test and a test on Mary's config.
  - **Rebuild:** `pnpm assets` changed only `mary.glb` (9,820 → 9,712 triangles). The other 16 GLBs are byte-identical.
- [x] **Poses:** angles per clip, from the standing pose:

  | Clip | Legs | Arms | Head |
  |---|---|---|---|
  | Walk | hips +15° / −20°, knee 0 / −5° | ±18°, elbows at rest | — |
  | Stop | 4° and −2° | +12° and −6°, elbows at rest | — |
  | Calm | — | right hand above the bag, left arm hangs | glance 10° |
  | Phone | — | right hand up, left arm hangs | −9° / −11° |
  | Buzz | — | jolt, dig, pull-out; ends one hand up | down 14° on the dig |

  - **Reduced motion:** holds the calm pose.
- [x] **Stride and speed:** `PLAYER_SPEED` is unchanged. The cadence stays one key per frame, with contacts on keys 0 and 2.
  - **The gap:** her legs cover about 0.3 m of the 0.83 m per step, so at full speed she glides, about 0.5 m per step.
  - **The lift:** the passing keys lift her 1 cm off the snow, so no foot is planted on two keys in a row. The lift is under a pixel at 28 m, so it does not hide the glide. The bob is 3.5 cm.
  - **The feet:** they turn with the legs, so heels and toes dip 3–5 cm into the snow. Turned flat, they open the ankle cut and show its cap.
- [x] **Tests:** `poses.test.ts`, "the owner's doll limits":
  - the hips, knees and arm swing, with the elbows and wrists at rest;
  - the calm hand above the bag (arm FK, checked against the skinned model);
  - one hand up on the phone and at the end of the buzz;
  - the head never tipped back.

  Mary's planted-foot test is replaced by contact keys on the snow and passing keys off it.
- [x] **Tears:** close-ups on magenta of every key show no gap at any joint.
  - **Fixed:** the hip tears. The head no longer tips back: that opened a slit at the front of the hood.
  - **Leftovers:** small dark caps under the hem from behind, and a hairline red line at the hood's chin when she looks down. Neither is visible at 28 m or 11.5 m.
  - **Not caught in-game:** the buzz reaction (the camera is on Santa by then); the motion was judged from stills only.
- [x] **Images:** `docs/art/mary-anim/`.
- [x] **Checks:** `pnpm check`, `pnpm assets`, `pnpm check-assets`, `pnpm build` and `pnpm check-size`.
- [x] **Docs:** ADR 0025 (proposed), the dated line in ADR 0009, and `docs/budgets.md`. T-089 needs no note: the cadence and the contact timing are unchanged.

## Open for the owner

1. **Which hand is calm?** Her right hand crosses her front to the bag on her left hip, as asked. On screen the bag is on the right, so she may have meant her left hand: compare in `calm-right-vs-left-hand.png`.
2. **The glide:** at 5 m/s her feet glide about 0.5 m per step. Keep it as part of the toy look, or slow `PLAYER_SPEED` (about 1.8 m/s matches her stride), or allow a larger leg swing.
