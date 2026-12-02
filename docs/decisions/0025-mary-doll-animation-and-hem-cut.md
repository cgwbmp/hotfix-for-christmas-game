# ADR 0025: Mary's doll animation and hoodie hem cut

Status: accepted (owner, 2026-12-01). The owner kept her right hand above the bag in the calm pose, and accepted the glide at full speed as part of the toy look (`PLAYER_SPEED` unchanged). Supersedes ADR 0009's "Mary's walk" row and its 9,732 triangles for Mary.

## Context

The owner's request (2026-12-01, verbatim): "lets fix mary animation / I want small doll movements / calm pos: right hand above the bag / moving/running: legs move 15-20' bending 5' max, arms 10-25' no bending / chat pos: only one hand up, other down / use blender if needed, make sure no torn textures/model".

**Joints.** Mary's rig already has every joint the request needs. These are the split-rig parts in `PART_JOINTS`:
- the torso (`Hips`), with the spine and shoulders fused into it;
- the head;
- each arm's shoulder (`Arm`), elbow (`ForeArm`) and wrist (`Hand`);
- each leg's hip (`UpLeg`), knee (`Leg`) and ankle (`Foot`).

The pivots are Meshy's joints. No joint has limits: the limits are in the pose data and its tests.

**Tears.** The old walk swung the thighs 25–38° with the cut through the hip joints, and the bottom band of the hoodie rode the thighs. It showed red shards at the hips from every side, worst from behind (`docs/art/mary-anim/hips-before-magenta.png`). It was a tear in the model, not in the texture.

**There is no run.** The game has no separate run speed or clip: `PLAYER_SPEED` is 5 m/s and Mary has one move clip, so "moving/running" is that clip.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Hip cut | `hemY: 0.55` for Mary (`tools/assets/config.ts`): a level cut under the hoodie, as Santa and Pip already have. The legs still pivot at their hip joints (0.593 m). Measured by texture colour, the hem's lowest edge is 0.556 m at the front and 0.587 m at the back. The knee and ankle cuts become level too. | The hem stays on the torso, so no red tears. 0.545 and 0.53 left 5 and 11 open cut edges, against 3 for 0.55. Unit-tested in `rig.test.ts`. |
| Angles | Swings are joint turns from her standing pose (`MARY_REST`), not from the vertical. Her bind legs lean about 6° forward (ankle 5 cm ahead of the hip). | The pose data and the tests read the same numbers. |
| Standing (`MARY_REST`) | Arms hang like a doll's, with the elbows straight (no forearm turn).<br>**Left arm:** 32° out and 8° back, so its hand shows behind the satchel.<br>**Right arm:** 26° out, so it clears her hip. | Hanging at 18°, as before, both hands sank 4–6 cm into her hips and the satchel. |
| Calm (`MARY_CALM`, idle and reduced motion) | **Right hand:** across her front, its fingers on the flap's inner top corner. The middle of the hand is 4.5 cm above the flap's top.<br>**Left arm:** hangs.<br>**Idle motion:** 36 frames calm, a 6 mm breath (12 frames), 30 calm, a 10° glance (14), 20 calm. | This is the literal "right hand above the bag". The satchel is on her left hip and her arm is short, so the middle of her hand reaches 9 cm short of the flap's inner edge (a grid search over the arm's turns found nothing further). |
| Walk | Four keys, one frame each at full speed, unchanged:<br>**Contact:** a scissor, front hip +15°, back hip −20° with a 5° knee. Both ankles sit within 6 mm of the snow.<br>**Passing:** legs nearly together, the swinging knee bent 5°, and the whole body 1 cm off the snow. The body bobs 3.5 cm between contact and passing.<br>**Arms:** they swing ±18° opposite the legs, with the elbows at rest.<br>`MARY_WALK_STEP`, the stride trigger and the contact keys (0 and 2) are unchanged, so footsteps, footprints and puffs fire as before. | The legs cover about 0.3 m of the 0.83 m she travels per step at 5 m/s, and one key per frame is already the fastest cadence, so her feet cannot keep pace with the ground: at full speed she glides, about 0.5 m per step (0.26 m per frame). The 1 cm lift only means no foot is planted on two keys in a row. At 28 m it is under a pixel, so on screen the feet still read as gliding. The back leg is the longer one, so it swings further. |
| Feet | They turn with the legs, so the front heel and the back toe dip 3–5 cm into the snow on the contact keys. | Turned flat, the ankle bends up to 25°, the level ankle cut opens, and its beige cap shows from behind (`ankles-level-soles-rejected-magenta.png`). |
| Stop | Hips −4°, arms +12° then −6°, legs 4° then −2°. | It was hips −9° and arms 28° with the elbows bent 25°. |
| Phone | **Right hand:** up in front of her chest, upper arm 40° forward, elbow 90°.<br>**Left arm:** hangs.<br>**Tap:** a wrist dip and a nod. | "Only one hand up, other down." |
| Buzz | **Jolt:** a small start (lift 2 cm, torso 2°, the left arm twitches out 6°).<br>**Dig:** the right hand dips into the satchel as she looks down at it.<br>**Pull-out:** halfway to the phone pose, then into `MARY_PHONE`. | One hand through the whole chain: calm (hand on the bag), dig, phone. It ends one hand up. |
| Head | Never tips back (`Head.x ≤ 0`, tested). The jolt's 6° and the stop's 2° are gone. | Tipping back opens a dark slit at the front of the hood, at the neck cut (`neck-head-tipped-back-magenta.png`). |
| Tests | `poses.test.ts`, "the owner's doll limits", over every key of every Mary clip:<br>• the hips;<br>• the knees;<br>• the arm swing, with elbows and wrists equal to rest;<br>• the calm hand above the bag, by arm forward kinematics checked against the skinned model to 0.1 mm;<br>• exactly one hand up on the phone and at the end of the buzz;<br>• the head never tipped back.<br>Mary's planted-foot test is replaced by contact keys on the snow and passing keys off it. | They encode the owner's limits. |

## Consequences

- **Triangles:** Mary ships 9,712 (was 9,820), with 757 cap triangles. Only `mary.glb` changed; the other 16 GLBs are byte-identical.
- **Joints in the close-ups** (`docs/art/mary-anim/`, magenta background):
  - No magenta shows at any joint in any key.
  - The shoulder balls and the elbows show clay.
  - The hips show the trouser-coloured caps as small dark or grey ledges under the hem, from behind and low.
- **Leftovers:**
  - The hood rim shows a hairline red line at the chin when she looks down (phone −9° and −11°, dig −14°). It is the T-057 behaviour, not a gap.
  - The left hand can still brush the satchel's back edge.
  - At play distance (28 m, about 60 px tall) and at the cold-open close-up (11.5 m) none of these was visible in the stills. That is a judgement from screenshots, not from watching the motion.
  - The buzz reaction was not caught in-game: by the time of the second cold-open frame the camera had swung to Santa. The buzz keys are checked in the pose sheet and the close-ups instead.
- **Not changed:** the walk cadence and the contact timing. Footsteps, footprints and puffs are as in ADR 0018.
- **Avatar:** `MARY_REST` now hangs the arms further out. The chat avatar sprite (`pnpm sprites`) was not recaptured: it frames only head and shoulders.

## Open for the owner

1. **Which hand is calm?** "Right hand above the bag" is taken as her right hand. The bag is on her left hip, so on screen it shows on the right when she faces the camera, and she may have meant her left hand. `calm-right-vs-left-hand.png` compares the two; the left-hand pose there is an untuned sketch.
2. **Walk at full speed:** within the 15–20° limit her feet cannot keep pace with 5 m/s, so she glides about 0.5 m per step. The 3.5 cm bob and the 1 cm lift don't hide it at play distance. Closing the gap needs one of:
   - a larger leg swing, which breaks the limit;
   - a slower `PLAYER_SPEED`, which changes gameplay (about 1.8 m/s would match her stride);
   - accepting the glide as part of the toy look. That is what ships.

**Update (owner, 2026-12-01):** "no need right hand shipped pos, just keep it down". The calm pose now has both arms hanging, as in her standing pose (`MARY_CALM` = `MARY_REST`'s arms). The buzz's dig into the bag keeps its own bent forearm. The calm test now checks that both arms are at rest.

**Update (2026-12-01, T-096, ADR 0026):** the tear audit re-measured the leftovers above. The left hand sinks 26 mm into the satchel at rest and 46–48 mm when the arm swings forward, and no arm angle inside the doll limits clears it; that is an open owner question in ADR 0026. The hood rim, the hem's cap ledges and a hairline at the knee cut show only up close.
