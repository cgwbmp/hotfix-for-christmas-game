# T-051 Style consistency spike

Phase: 3 · Depends on: T-050 · Spec: "Open risks" #3

## Goal
Prove that Meshy output looks like one handmade set before generating everything.

## Do
- Generate, following the skill's image-first route (reference image → owner approves → image-to-3d): Mary (from `references/characters.jpeg`, cropped to her alone), one reindeer, one hangar shell with its roof prop, and one pine tree.
- Put all four in the grey-box forest with the target lighting and post-processing; render a still from the play camera.
- Test the rigid-rig route on Mary (SPEC "Animation style": zero mesh deformation). Meshy's rigging makes a skinned mesh that bends at the joints, so try, in this order:
  1. **Rigidify:** keep Meshy's skeleton and set every vertex's weight to 100 % on its dominant bone (gltf-transform script). Check the joints: gaps or overlaps are fine if they read as ball joints. Add small sphere meshes at elbows, knees and shoulders if they don't.
  2. **Split parts:** cut the mesh into separate rigid parts (head, torso, upper/lower arms, hands, legs, feet) by dominant bone, parent each to its pivot, and drop skinning altogether.
  Pick the one that looks more like a toy and record it.
- Test animation on the stepped clock (T-011): a Meshy library walk resampled to 12 FPS with STEP interpolation, against a 4-pose walk written by hand as data. Record which looks better.
- Check against budgets (T-006) and the bible. Try retexture with a shared style image if pieces don't match.
- Write findings in `docs/art/spike.md`: what prompt/model settings worked, consistency issues, triangle/texture sizes, cost per asset, recommended pipeline. Throwaway: keep only what the owner approves.

## Note
The spec lists this risk as "test first". The owner chose Meshy only after gameplay approval, so it runs here; it can be pulled before T-042 only with explicit owner approval.

## Acceptance
- [ ] Owner approves the look (or the plan changes, e.g. hand-tuned materials, a different texture model, or manual cleanup).
