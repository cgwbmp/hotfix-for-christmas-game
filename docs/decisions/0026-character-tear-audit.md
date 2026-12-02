# ADR 0026: Character tear audit

Status: accepted (owner, 2026-12-01). The owner kept the leftovers as they are: Mary's left hand dipping into the satchel on the forward swing, Santa's leg tops at the coat hem in the walk, and Pip's neck slit. All are hidden at every game camera. Pip's arm fix (`armRadius: 0.1`) ships.

## Context

The owner's request (2026-12-01, verbatim): "recheck characters for torns, use blender if need".

**Scope.** Mary, Santa, Pip and the shared reindeer, with Nova's head torch and privacy blur. Every key of every clip in `src/world/poses/`, plus the poses held outside clips (`MARY_REST`/`MARY_CALM`, `SANTA_REST`, `PIP_REST`, `REINDEER_LOCKED`). Santa's boarding and riding are `SANTA_IDLE` and `SANTA_WAVE`; the herd in its harness and in flight idles (`REINDEER_IDLE`).

**What counts as a tear:**
- a gap, crack or hole at a joint;
- an open cut showing the inside or the background;
- a stretched or misplaced texture at a cut or cap;
- stray shards;
- a part through another;
- a seam that opens in a pose.

## Method

| Step | How | Why |
|---|---|---|
| Renders | A throwaway three.js page on the shipped GLBs, posed by the game's own `createPoser`. Every key from the front, both sides, three-quarter and behind (8° up), and from above at the play camera's 60° pitch. Close-ups at each joint, and game-camera frames (1280×720, fov 40, pitch 60) at 28, 17.4 (takeoff door shot), 11.5, 9.5 (Santa's window), 8.4 (buzz) and 6 m (takeoff close-up). Blender was not needed. | Blender would have needed the turn convention re-implemented; the page runs the game's code. |
| Detection | A flat pass per render: part id in red, cap or ball in green (triangles whose three UVs are equal), back faces in blue. Per image it counts back-face pixels (the inside of a shell), exposed cap pixels, background enclosed by two or more parts, and background slits between two parts. The flags were reviewed by joint and key: each joint a key flagged got close-ups from several sides, with the flags drawn over the render. Slit boxes fire on many legitimate narrow gaps (a hand by the hip), so they only pointed where to look. | All four materials are double-sided, so an opening shows the shell's inside, not the background; a magenta count alone would pass it. |
| Controls | The detector flags all three known tears: Mary's hips before T-095 (cap and inside areas at the hem), her head tipped back 10° (cap at the front of the neck), and the level-sole ankle turn ADR 0025 rejected (ankle caps from behind). | So a clean result means something. |
| Numbers | Arm, leg and hem measurements on the raw models (texture colour per vertex); hand, leg and head interpenetration by winding number; the reindeer's open piece ends against the other pieces. | Eyeballing alone misses what a 60° camera hides and what a magenta background exaggerates. |

## Findings

| Character | Finding | Keys | Seen at | Done |
|---|---|---|---|---|
| **Pip** | **Tunic wings.** Past the shoulder plane and above `armMinY` (0.42 m) his arm part took the tunic's sides down to the belt, out to 0.18 m from the arm's line. They lifted off as green wings with the arms up or forward, and left dark flecks at the belt. | jump air and beam (worst), worry, walk, rest | **17.4 m** (the takeoff door shot, where he jumps) and 11.5 m; a pixel or two at 28 m | **Fixed:** `armRadius: 0.1` in `PIP_RIG` |
| Pip | Neck slit: with his head tipped down, the skin-coloured neck cap shows as a light stripe under his hair at the back, at most about 1 cm. | worry (−10°, −12°), jump crouch and land (−6°) | only up close, from behind; in those keys he faces the camera | Not fixed (owner decision 3) |
| Mary | The hood rim lifts at the back as she looks down: small dark jags and a patch of the hood's inside at the nape, 1–3 cm. | phone (−9°, −11°), dig (−14°), glance | from behind and above at 8.4–11.5 m, about a pixel; not at 28 m | Not fixed: the T-057 leftover ADR 0025 lists |
| Mary | Left hand into the satchel's back corner: 26 mm at rest, 46–48 mm when the arm swings forward. | rest, calm, walk contact-R, stop overshoot | only up close (not at 8.4, 11.5 or 28 m) | Not fixed (owner decision 1) |
| Mary | Grey cap ledges under the hoodie hem, and a hairline (about 2 mm) at the knee cut on the walk's bent knee. | walk, stop | only up close, from behind or low; the 60° camera looks down past them | Not fixed: accepted in ADR 0025 |
| Mary | Shoulder caps show as flat hoodie-red facets from the side; the phone's 90° elbow is a blocky bend with sleeve-red caps. No gap shows through either. | all | up close | Not a tear |
| Santa | Raised right arm: a strip of the coat's inside under the armpit (about 7 × 2 cm, dark red on red), and coat-red cap facets on the shoulder. | wave (window, aboard the sleigh), knock | only up close; clean at 9.5 m (window) and 6 m (takeoff close-up) | Not fixed: the T-057 leftover (ADR 0013) |
| Santa | Walk: the legs' level top caps tilt out of the coat hem as red wedges, with dark wedges at the back on the 30° knee bend. His thigh swings about the hip joint, 22 cm above the hem cut (0.38 m). | walk (takeoff, 0–7 s) | only from low angles; at the game's 60° pitch the coat's bell hides the hem at 17.4, 9.5 and 6 m | Not fixed (owner decision 2) |
| Santa | Mitts press into the round coat at his sides. | all with arms down | reads as hands resting on his belly | Not a tear |
| Reindeer | Hairline back-face slivers on the face, sub-pixel at every game camera. The open ends stay inside other pieces in every key (the body's never show). Meshy left two open edges that show in the bind pose already: on the muzzle (63 mm) and at the top of the left hind thigh (24 mm, 38 mm in the hop and trot), a hairline see-through slit there. | hop air, trot | only up close | Not fixed: Meshy's model |
| Pip | After the fix: from behind, a small shard and tunic-green caps at the raised shoulder; from the side, a pale stripe band where the shoulder ball shows in jump air; thin dark wedges at the knees on the 45° passing bend and in the jump's air key. | jump air and beam, walk passing | only up close, from the side or low; clean from above | Not fixed: rigid-joint leftovers |
| Mary | A dark patch of the inside under the hem at the front left, beside the satchel. | walk contacts | only up close and low; dark on dark trousers, clean from above | Not fixed |
| Santa | The sill clip inside his office (Santa.tsx) cuts him level with the sill: the beard's straight lower edge sits on the sill, and no inside shows. | window idle, wave, knock | checked in game at the 9.5 m cold-open shot | Not a tear |
| Nova | The torch sits on the head in every key. The blur is a flat card: from the side it reads as one, crossing the antler roots. | all | by design (T-008) | Not a tear |

**Every game camera looks down at 60°** (the play view, the cold open, the takeoff). So tears under a hem or at a low angle never reach the screen; shoulders, the nape and raised arms do.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Pip's arm | `armRadius: 0.1` (`tools/assets/config.ts`), the T-057 arm-radius cut Santa already uses. | Measured from the shoulder–wrist line on the raw model: the gold cuff reaches 0.093 m (left; 0.088 m right), the tunic's sides 0.18 m. With 0.1 the cuffs stay whole in every arms-down key (no T-057 gold shards) and the tunic stays on the torso. 0.095 measured slightly better but leaves the cuff 2 mm; 0.11 showed more of the shell's inside with the arms up (jump air 2,689 → 4,413 pixels against 0.095). |
| Mary's arm | No radius. | Tried at 0.11 m: her puffy sleeves and the hoodie beside them belong together, so the hoodie's sides went to the torso and showed about four times the exposed cap area and six times the inside. |
| Santa's walk | Unchanged. | Hidden at every game camera. The knee-carried sketch moved the wedge to the knee and changes the waddle (decision 2). |
| Guards | Tests on the shipped GLBs (below). | So the next rig or pose change cannot bring a tear back unnoticed. |

## Tests

**`tools/assets/rig.test.ts`, "shipped character rigs in every pose"** reads the committed GLBs, poses them with `createPoser` and skins them rigidly:
- **Arm reach.** Each upper arm stays within its reach of the shoulder–wrist line: Mary 0.145 m, Santa 0.19 m and Pip 0.1 m (both their `armRadius`). Pip before T-096: 0.18 m.
- **Pip's radius.** It sits between the cuff (0.093 m plus 5 mm) and 0.1 m.
- **Hems.** No body surface above a character's `hemY` rides a leg, but for the corners of the 2–6 three-part crotch triangles the rig leaves unclipped.
- **Cut openings.** In every key, each cut loop's widest opening per part pair is checked: how far a loop point lies outside the part across the cut, by winding number. The bound is today's value plus at least 2 mm, rounded up to 5 mm. A rigid rig opens by angle × radius and caps show the opening as clay, so this is a regression tripwire, not a tear count. It catches both known tears: Mary's hips before T-095 opened 0.114 m (now 0.045), Pip's shoulders before T-096 0.138 m (now 0.089). The static guards fail on them too: Pip's old arm reached 0.181 m, and 309 of old Mary's body vertices rode her legs above the hem.
- **The reindeer's open piece ends.** Each part's widest exposure over every key, bounded the same way.

**`src/world/poses/poses.test.ts`, "every pose the game shows is one the tear audit checks":** whatever `maryPose`, `santaPose`, `pipState` and `reindeerPose` return across their inputs is one of the audited keys. A new clip has to join the audit.

## Consequences

- **Only `characters/pip.glb` changed:** 9,046 → **9,069 triangles** (caps 709 → 718 triangles, one-sided cuts 16 → 0), 269,960 → 269,876 bytes. The other 16 GLBs are byte-identical. Mary 9,712, Santa 9,286, reindeer 6,844, all unchanged and within budget (15k, 15k, 8k).
- **Pip in the detection sweep** (12 views per key, summed), before → after: the inside showing falls 68–89 % in every key (jump air 16,619 → 3,176 pixels), exposed caps 12–66 %.
- `tools/assets/rig.test.ts` now takes about 6 s (it reads and poses four GLBs); the full `pnpm check` test run took 7.5 s.
- **Not located one by one:** the cut edges the build leaves open (Mary 3, Santa 31; ADR 0009 places Santa's in the thigh bands under his coat). No inside showed at those spots in the renders, and the 60° camera does not see under the coat.
- **`pnpm assets` is deterministic:** a second run gave the same `pip.glb` bytes and manifest.
- **Not recaptured:** Pip's phone avatar (`pnpm sprites` frames his head and shoulders from the GLB). Its tool uses port 5931, which this task could not use.
- **Images** (`docs/art/tear-audit/`; renders on the shipped GLBs, 1280×720 stills on SwiftShader with soft effects on):
  - **Every key on magenta**, 7–8 views each: `mary-`, `santa-`, `reindeer-` and `nova-keys-magenta.png` (unchanged by T-096); `pip-keys-before-` and `pip-keys-after-magenta.png`.
  - **The fix:** `pip-shoulder-wings-closeup-before-after.png`, `pip-jump-detect-before-after.png`, and `pip-game-distances-before-after.png` (28, 17.4 and 11.5 m).
  - **Each leftover**, with the detect overlay (caps yellow, inside green, gaps boxed): `pip-neck-slit-…`, `mary-neck-hood-rim-…`, `mary-hips-hem-ledges-…`, `mary-left-hand-satchel.png`, `mary-phone-elbow-…`, `santa-raised-shoulder-…`, `santa-walk-coat-hem-…`, `reindeer-hind-thigh-open-edge-…`, `reindeer-head-from-above-…`, `pip-after-raised-shoulder-and-knees-…`, `mary-walk-hem-front-left-…` and `nova-head-torch-blur.png`. The sill clip: `game-cold-open-santa-window-sill-crop-x4.png`. Game-camera frames: `mary-` and `santa-game-distances.png`.
  - **Detector controls:** `detector-control-mary-hips-before-t095.png` and `detector-control-head-back-and-level-soles.png`.
  - **Owner options:** `owner-1-…`, `owner-2-…` and `owner-3-….png` (untuned sketches).
  - **In game:** `game-play-28m-*.png`, one per character (Santa in his window with Pip pacing, Pip's finale jump, Nova locked and happy), with `game-play-28m-crops-x3.png`; Santa knocking in the cold open (9.5 m); and the takeoff door shot (1.5 s), the team (6 s) and the close-up on Santa (14.96 s). None of the leftovers above shows in these stills.

## Open for the owner

1. **Mary's left hand and the satchel.** No left-arm angle inside the doll limits clears the bag when the arm swings forward. A grid of hang and swing angles found:
   - **Rest only:** the arm 4–8° further back clears the bag at rest, but the forward swing then sinks the hand 36–52 mm.
   - **Every key:** clearing it everywhere needs the arm 44° out from her side and 20° back, a visibly wider stance.
   - **One-way swing:** the left arm swings back only, against the "arms 10–25°" swing.
   
   Keep as is, widen the stance, or swing one way? A sketch of the wide stance: `owner-1-mary-left-arm-options.png`.
2. **Santa's walk under the coat.** I recommend keeping it: it is hidden at every game camera.
   - **The alternative:** move his stride from the hip to the knee, 3.5 cm under the hem cut instead of 22 cm above.
   - **The sketch** (`owner-2-santa-stride-hip-or-knee.png`, same angles) keeps the legs' tops inside the coat. But a red wedge then opens at the knee from the side and behind, and the steps get shorter, so the waddle changes.
   
   Keep it, or change the waddle?
3. **Pip's neck slit.** It shows only from behind, and he faces the camera in those keys.
   - **The option:** a smaller head tilt in the worry and crouch keys (−10°/−12° and −6° now).
   - **The sketch** at −4° (`owner-3-pip-worry-head-tilt.png`) narrows the stripe but does not close it, and his fretting reads less.
   
   Keep it, or tilt less?
