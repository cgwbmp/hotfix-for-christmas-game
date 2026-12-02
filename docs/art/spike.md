# Style consistency spike (T-051)

Status: **findings for owner review** (2026-11-18). Owner look approval: **approved (2026-11-18)**. Throwaway: only the models the owner approves are kept; the spike code is kept for reference in `tools/spike-t051/` (not built or shipped). T-052 ports the chosen method into a build script.

Images: `assets-src/meshy/spike/`. Source models and their four-view renders: `assets-src/meshy/<asset>/` (`views.png`, `*.provenance.json`).

## Verdicts

| Question | Answer |
|---|---|
| One handmade set? | Yes, mostly: matte clay, the same red, gold and cream, soft shapes. Drift: gold renders orange-ish, cream darker than the tokens (below). |
| Rig method | **B, split parts**, with planar cuts and shoulder balls. Ship it as one skinned mesh with 100 % rigid weights (see "Rig test"). |
| Walk | **Hand-written 4-pose walk** on the 12 FPS clock. Judged from stills and contact sheets only; the owner should watch it live before T-053. |
| Forest | The real `Scene` mounted with the models swapped in. Draw calls pass. Triangles are **2× over budget**, mostly trees. |
| Budgets | Every asset is within its per-asset triangle budget. The scene triangle budget, texture memory and download size all fail as delivered (2K PNG inside each GLB). |

## What worked in Meshy

- **Image first.** `gpt-image-2-5-flare` image-to-image (12 credits). The inputs differed per asset (see the provenance files):
  - **Mary:** one input, her crop of `references/characters.jpeg`, plus a second edit pass for the thumbs.
  - **Reindeer:** `references/characters.jpeg` as a style anchor only, with no design crop.
  - **Hangar:** a crop of `references/world.jpeg` for the design, plus `references/characters.jpeg` for material and light.
  - **Prop and tree:** a crop of `references/world.jpeg` for the design, plus the approved hangar image (`assets-src/meshy/hangar-shell/image_0.png`) as the style anchor.

  Prompts follow the bible template, with hex tokens and "no …" negatives written in.
- **Image-to-3d** (15 credits): `--model-type smart-topology`, `--ai-model meshy-t2` for static props, the default `meshy-t2.5` for Mary with `--pose-mode t-pose`, `--target-polycount`, and `--texture-model meshy-n1` (2K base colour, no PBR maps). Materials come in matte (roughness 1, metalness 0) and double-sided.
- **Rigging** (5 credits): `--height-meters 1.6`. It gives 24 joints with no fingers, and the walk clip comes bundled for free.

## Per asset

| Asset | Target faces | Faces | Over target | Budget | GLB | Embedded texture | Credits |
|---|---|---|---|---|---|---|---|
| Mary (rigged) | 7,500 | 7,789 | +3.9 % | 15k | 3.76 MB | 2048² PNG, 3.19 MB | 44 |
| Reindeer | 6,500 | 6,844 | +5.3 % | 8k | 2.95 MB | 2048² PNG, 2.67 MB | 27 |
| Hangar shell | 7,500 | 8,191 | +9.2 % | 10k | 3.83 MB | 2048² PNG, 3.48 MB | 27 |
| Prop (stabilizers, one unit) | 4,000 | 4,169 | +4.2 % | 5k | 2.36 MB | 2048² PNG, 2.19 MB | 27 |
| Pine tree | 1,200 | 1,298 | +8.2 % | 1.5k | 2.36 MB | 2048² PNG, 2.30 MB | 27 |
| **Total** | | | | | **15.3 MB** | | **152** |

Mary's 44 credits: image 12, thumbs edit 12, model 15, rig 5. Each of the others: image 12, model 15.

## Consistency findings

- **Face counts overshoot the target by 4–9 %.** Set targets about 10 % under budget. The hangar went over the owner's 8,000 limit and was accepted.
- **A single-view image gives a mirrored back.** The hangar has a second door on its rear end (`assets-src/meshy/hangar-shell/views.png`). For assets with a distinct back, give a back view or accept the mirror.
- **Every GLB is 2–4 MB** because of an embedded 2K PNG. T-052 must resize the textures and convert them to KTX2.
- **Colour drift.** Gold (`#d4a634`) renders orange-ish, and cream (`#f1e3c4`) drifted darker (hangar bands and arch in `assets-src/meshy/spike/forest-still-desktop-1280x720.png`). Fix by hue-correcting the texture in T-052 or by hand-tuned materials. Retexturing with a shared style image was not tried, because this spike ran no Meshy commands.
- **Thin parts survive only where the reference made them fat.** The propeller blades came through as fat paddles. The reindeer antlers came out thinner than in the image. The hangar texture shows faint thin yellow scribbles on the red (visible in `assets-src/meshy/spike/forest-still-desktop-crop-mary-3x.png`).

## Rig test (Mary)

**Mary's mesh has 19 connected components** (joined by shared vertex position; 6,648 vertices, 3,972 unique positions):

- one welded body (4,639 triangles: head, hair, hoodie, trousers, shoes);
- 18 loose pieces: two hands, glasses (2 rims, bridge, 2 top bars), bag body, bag flap, three tools in the bag, strap front and back, two drawstrings, two items in the right trouser pocket.

Splitting into parts is therefore feasible, but the body still has to be cut.

**Accessories ride one bone each.** Every loose piece follows the majority bone of its own vertices, with these exceptions:

- pieces inside a bag box (left hip, x 0.05–0.40 m, y 0.42–0.85 m) go to the torso;
- pieces reaching the chest (above 0.85 m, not on an arm) go to the torso: the strap and the drawstrings;
- pieces above the neck joint go to Head.

On the welded body, everything above the neck joint goes to Head: hair, bun and side-locks, and the top of the hood. The hands stay on the hand bones. The pocket items ride the right thigh.

**Cutting.** Cutting per triangle by dominant bone, as first planned, gives sawtooth seams (`assets-src/meshy/spike/rig-parts-dominant-bone.png`, bind pose only). Smart topology makes long triangles, so every seam zig-zags. What works:

- **Planar cuts** through the joints: shoulder, elbow, wrist, neck, hip, knee and ankle planes, plus a crotch plane.
- The shoulder plane sits where the sleeve clears the torso silhouette: 3.4–4 cm out from the joint, measured from the mesh.
- Triangles that span a cut are **clipped exactly on the plane**: 529 of them.
- Planar vertex assignment matches the planes. With the same clipping, it leaves 4 one-sided cuts and 2 three-part triangles; dominant-bone assignment leaves 210 and 8.
- Result: 14 rigid parts, 8,839 triangles (+13 % from clipping) (`assets-src/meshy/spike/rig-parts-planar.png`).
- The torso is one rigid piece on Hips. Spine, shoulder, neck and toe bones are fused.
- The Meshy clip is **retargeted** so each part bone keeps its original world rotation. Simply dropping the fused bones' tracks left the arms half-raised, because Meshy lowers the arms partly through the shoulder bones.
- Parts are baked into bone space with `boneInverse × bindMatrix`. The 0.01 Armature scale cancels out; the parts land correctly.

**A vs B** (`assets-src/meshy/spike/rig-compare-walk-poses.png`, `assets-src/meshy/spike/rig-closeup-joints.png`):

- **A, rigidify** (each vertex 100 % on one bone). The mesh stays closed, but every triangle that spans two bones still stretches. That shows as wedge creases at the shoulders when the arm swings. It reads as a stiffly skinned person, not a toy, and it breaks SPEC "zero mesh deformation".
- **B, split parts.** It is truly rigid: elbow and knee cuts read as toy hinges with no visible gap. Open cuts show where a part swings away:
  - a white gap at the shoulder, filled by a ball;
  - the inside of the hoodie hem when the thigh swings.
- **Balls.** Shoulder balls, coloured from the texture, help: they read as a shoulder pad. Elbow and knee balls stay hidden inside and are not needed. Hip balls peek out under the hem as dark bumps: drop them.

**Recommendation: B geometry, delivered as A** (not built in the spike: there, B ran as separate meshes). Cut the parts as above, duplicating vertices at each cut. Keep them as **one skinned mesh with 100 % weights on the part bone**. That gives zero deformation, the standard `AnimationMixer`, and one draw call. 14 separate meshes would cost 14–16 draw calls per character.

T-052 also needs to:

- cap the open cuts, or extend the hoodie hem inside the trousers;
- add shoulder balls.

T-053 should generate characters in **A-pose** (`--pose-mode a-pose`, supported by meshy-cli 0.8.6). Arms that start lowered need a much smaller rotation at rest than from the T-pose; the angle was not measured.

## Walk (both stepped at 12 FPS, rig B with shoulder balls)

Contact sheets (12 consecutive stepped frames, side view):

- `assets-src/meshy/spike/walk-sheet-meshy-stepped-rigB.png`
- `assets-src/meshy/spike/walk-sheet-hand4pose-rigB.png`
- reference: `assets-src/meshy/spike/walk-sheet-reference-skinned.png`

- **Meshy walk through `stepped(t)`.** It matches the skinned reference pose for pose and the parts stay solid. But it is a realistic human gait: heel kick and 12 distinct poses a second. It reads as choppy motion capture, not pose-to-pose.
  - The clip is 1.033 s, not a whole number of 1/12 s frames. `stepped(t) % duration` therefore drifts: 12.4 poses per cycle, with a pose repeated or skipped every few loops.
- **Hand-written 4-pose walk** (contact-L, passing, contact-R, passing; 3 frames each, so a 1 s cycle; bone rotations as data on top of the bind pose). It has clear holds, abrupt changes, a stiff posture and toy-like weight transfer: it fits SPEC "Animation style".
  - Needs tuning: a stronger lift in the passing pose and more arm swing.
  - It costs no credits, so T-053's library-action line (about 30 credits) can go.
  - At `PLAYER_SPEED` 5 m/s a 1 s cycle covers 5 m, so the feet will skate. Try 2 frames per pose, or accept the skate as toy-like.
- **Recommendation:** hand-written pose data. Meshy clips can serve as reference for the key poses.

## Forest still

**What was mounted.** The real `src/world/Scene.tsx` (Forest, Reindeer, Plaques, Mary, CameraRig, ShareCapture) ran with App's Canvas settings (`shadows="percentage"`, fov 40) and its own lighting, with no post-processing. A wrapper outside `src` hid the placeholders by geometry identity and added the models. Nothing was approximated.

**Placement and scale:**

| Model | Placement and scale |
|---|---|
| Trees | Whole ring, one instanced mesh. Height fitted to the grey-box tree (5.15 m × the ring's instance scale). |
| Hangar | Non-uniform scale: footprint fitted to `2·HANGAR.halfWidth × 2·HANGAR.halfLength` (5 × 6 m). Height keeps the arch (y scale = x scale), giving 3.55 m. |
| Propeller | Two units on the stabilizers roof at z ±1.2, as in `RoofProp`. Rotor 2.2 m wide. |
| Reindeer | All nine spots, 1.6 m tall to match the grey box. The bible says hip-to-shoulder height of Mary, so in the still they stand as tall as Mary: probably too big. |
| Mary | Rig B, mid-stride on the path at (−7.6, −3.4). |

**Stills:**

- `assets-src/meshy/spike/forest-still-desktop-1280x720.png`
- `assets-src/meshy/spike/forest-still-phone-844x390.png`
- `assets-src/meshy/spike/forest-still-greybox-baseline-1280x720.png`
- `assets-src/meshy/spike/forest-still-desktop-crop-mary-3x.png` (pixels enlarged)

**Observations:**

- The trees and hangars sit together well; the set reads as clay.
- **The Meshy hangar is 3.55 m tall, against the grey-box 2.5 m.** Grey-box roof props placed from `HANGAR.halfWidth` get buried: the gift-list scroll is hidden, and the stealth cloth is half-hidden. T-056 should place props from the shell's real height, or the shell gets y scaled to 2.5 m (squatter). Owner decision.
- **Mary is about 30 px tall at 1280×720** (about 15 CSS px on the phone still). The silhouette reads (silver bun, red hoodie), but joint detail is invisible at play distance. Cut quality matters mostly in the cold-open close-up (zoom 0.32).
- The reindeer reads as a deer; the antlers are thin from above.

## Budget numbers (renderer.info)

| Item | Meshy set | Grey box | Budget |
|---|---|---|---|
| Draw calls, main pass | 58 (phone 65) | 58 | ≤ 150 ✓ |
| Draw calls, including shadow pass | 110 (phone 117) | 102 | ≤ 150 ✓ |
| Triangles, main pass | **629.7k** | 49.5k | ≤ 300k ✗ |
| Triangles, including shadow pass | 1.26M | 74.6k | |
| GPU texture memory (estimate, 5 × 2048² RGBA + mips, as loaded) | about 112 MB | | ≤ 64 MB ✗ |
| Payload (5 GLBs) | 15.3 MB | | ≤ 8 MB to playable ✗ |

How to read the triangle numbers:

- They count what is submitted. Instanced meshes are not frustum-culled (same as `src/world/Instanced.tsx`), so the whole ring counts.
- Trees are 366 × 1,298 = 475k, 75 % of the total.
- **The budgets conflict with each other:** 366 trees at the 1.5k tree budget is 549k, more than the 300k scene budget.

Fix candidates, owner to pick:

- trees at about 400–500 triangles;
- the ring split into culled sectors;
- no shadows from the back rows;
- impostors for the outer rows.

Draw calls: as separate meshes, characters would add 14–16 calls each. As one rigid skinned mesh they add 1.

Textures: at play distance Mary covers about 30 px and a hangar about 150 px, so 512–1024² KTX2 is enough. That is about 1.4 MB of GPU memory each at 1024² in BC7/ASTC.

## Recommended pipeline, T-052…T-056

1. **T-052 build script** (gltf-transform, a dev dependency). For every GLB:
   - centre the footprint on the origin and put the base on the ground;
   - resize textures to 1024² (512² for characters) and convert to KTX2;
   - hue-correct gold and cream;
   - compress with meshopt;
   - check triangles with `check-assets`.

   For characters, port the spike's method:
   - accessory-to-bone rules by component;
   - planar cuts with exact clipping;
   - one skinned mesh with 100 % weights;
   - shoulder balls;
   - capped cuts;
   - retargeting for any Meshy clip.
2. **T-053 characters.**
   - Image-first as above, `--pose-mode a-pose`, target about 10 % under budget.
   - Rig in Meshy for the joint positions (5 credits).
   - Animation as hand-written pose data on `stepped()`; no library actions.
3. **T-054 reindeer.**
   - The base mesh (6.8k) fits.
   - Ask for antlers "fatter than a finger" in both the image and the model prompt, and check them before accepting.
   - A rigid split is optional: today the reindeer move as one body.
4. **T-055 trees and set dressing.**
   - Tree target ≤ 500 triangles, or LOD.
   - Sector-cull the ring.
   - Back rows cast no shadows.
5. **T-056 roof props and interiors.**
   - Exaggerate thin parts in the reference image.
   - Place props from the shell's measured height.
   - Give a back view where the back differs.

## Open for the owner

- [x] Look approved by the owner, 2026-11-18. Scene triangle budget raised to 650k (owner, 2026-11-18; see `docs/budgets.md`).
- [ ] Rig B as one rigid skinned mesh; characters generated in A-pose.
- [ ] Hand-written pose walks instead of Meshy library actions.
- [ ] Hangar height: 3.55 m (keeps the model's proportions) or 2.5 m (squashed to the layout).
- [ ] The tree budget against the scene triangle budget (above).
- [ ] Texture resolution: 512–1024² KTX2.
