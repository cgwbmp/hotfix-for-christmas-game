# ADR 0009: Character rig caps and pose data

Status: accepted (owner, 2026-11-19). Owner approved the look of Mary, Santa and Pip (stills in `docs/art/t053/`) and Mary's 9,732 triangles. Santa's and Pip's shoulder shards are approved for now and moved to T-057.

**Superseded in part (2026-12-01, T-095, ADR 0025):** Mary's poses now follow the owner's doll limits (hips 15–20°, knees ≤ 5°, arms 10–25° with the elbows at rest, a calm right hand above the satchel, the phone in one hand). The "Mary's walk" row below no longer holds: her stride covers about 0.3 m of the 0.83 m per step, so the passing keys lift her 1 cm off the snow instead of keeping a planted foot. The cadence and contact keys are unchanged. Mary's hip cut is now a level `hemY` cut under the hoodie, as for Santa and Pip, so she ships 9,712 triangles (was 9,820).

**Update (2026-12-01, T-096, ADR 0026):** a tear audit of every key found Pip's arm part taking his tunic's sides as wings when his arms rose. His arm is now bounded by `armRadius: 0.1`, as Santa's is, and he ships 9,069 triangles (was 9,046). The other leftovers here (Santa's raised shoulder, Mary's hood rim) were re-measured there.

## Context

T-053 ships Santa and Pip through the T-052 split-part rig (ADR 0006), caps the open cuts on all three characters, and replaces the grey-box Mary, Santa and Pip with posed GLBs. Santa and Pip break assumptions the rig made for Mary, and the walk cannot both look like the spike's 1 s cycle and keep pace with `PLAYER_SPEED` (5 m/s).

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Cut caps | Every closed loop of cut edges on a part gets a flat polygon (ear clipping) in one texel of that part's colour, picked like the shoulder balls. Small islands a cut strands on the wrong side (hood folds past the shoulder plane) move back to the part around them. | Closes the armpit, shoulder and hip gaps seen in T-052 without regenerating anything. |
| Broken loops | Gaps up to 4 cm (an unclipped three-part triangle at the crotch) are bridged; a chain that runs most of the way round (chord < 0.7 × chain) is closed with a chord. Left open: Mary 3 cut edges, Santa 31 (thigh bands under his coat), Pip 0. | A loop also breaks where the arm-radius or arm-height limit, not a plane, bounds the arm. |
| Santa's head | **Fused into the torso** (`fuseHead`): no neck cut, and no pose turns his head. | His head sits in his shoulders (arm joints above the neck joint) and the beard hangs over the chest to 0.95 m: no plane separates head from body. He nods and leans with his whole body. |
| Coats and tunics | `hemY`: a level hip cut just under the hem (Santa 0.38 m, Pip 0.20 m); the skirt stays on the torso, the legs below swing from their hip joints. Knee and ankle cuts are level too. | Cuts through the hip joints split the skirt down the middle and swung it with the thighs. |
| Pip's legs | `symmetricLegs`: knee and ankle cuts from the two legs' joints averaged and mirrored. | His curled shoes put the ankle joints 5.5 cm apart in depth. |
| Pose data | Key poses as data in `src/world/poses/*.ts` (no React, three or zustand): degrees per rigid part, in the character's own axes, applied by `src/world/characterRig.ts` once per frame of the 12 FPS clock. No mixer, no crossfade. | ADR 0006 chose hand-written poses; data keeps them testable. |
| Mary's walk | 4 keys, **one frame each** (a 1/3 s cycle), advanced by distance travelled, at most one key per frame. Each key moves her planted foot back by exactly one frame of travel at full speed (unit-tested with leg kinematics from the rig). | At 5 m/s the spike's 3 frames per key slid the feet about fivefold. Her 0.59 m legs need a crouched, scurrying stride (thighs 25–29° fore and aft, hips 5 cm down) to keep pace. Slower (analog stick, accelerating) the keys hold longer instead of skating. |
| Santa's finale walk | Not speed-matched: the cutscene moves him about 36 m in 5 s; the waddle holds each key 2 frames. | The path comes from the cutscene timing (T-030), not from his legs. |
| Character scale | Shipped size: Mary 1.60 m, Santa 1.75 m, Pip 1.10 m (bible). | The grey-box Mary was about 1.85 m. |
| Play camera | Closer: `DISTANCE` 36 → 28 m (owner request and approval, 2026-11-19). The cold-open close-up (11.5 m) and the takeoff shots (41–58 m) keep their distances. | At 36 m the shipped characters were 12–20 px tall on a phone. |
| Loading | Only the model suspends: Mary's controller, `sceneReady` and the cold open never wait for a GLB. The grey-box figure shows while a model loads, or, with a console error, if it fails. | A failed or slow asset must not stop the game. |

## Consequences

- **Mary's shipped triangles rise from 9,175 (accepted in ADR 0006 and `docs/art/bible.md`) to 9,732**: 761 cap triangles, fewer elsewhere. Santa ships 9,162 and Pip 8,961. All are within the 15k character budget; the owner accepted Mary's new number on 2026-11-19.
- Close-ups show leftovers. **Santa's raised shoulder** (wave and knock, his main window poses) shows angular red shards where the arm-radius limit, not a plane, bounds the arm; clearest from the side and back, small from the front. A wider radius made it worse (tried 0.23 m). Pip shows small gold shards at the shoulders; Mary's hood rim lifts with her head when she looks down. At play distance they were not visible in the stills; that is a judgement from screenshots, not a measurement.
- At the phone play camera the characters were about 12–20 px tall at 36 m; at 28 m they are about 29 % taller. They read by colour and shape (red and silver Mary, red and white Santa, green Pip), not by detail.
