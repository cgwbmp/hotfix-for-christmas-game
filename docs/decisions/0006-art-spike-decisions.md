# ADR 0006: Art pipeline decisions from the style spike (T-051)

Status: accepted (2026-11-18). Owner approved the look of the five spike models. Findings: `docs/art/spike.md`.

| Decision | Choice | Why |
|---|---|---|
| Generation route | Image first: `gpt-image-2-5-flare` image-to-image anchored on a reference crop plus an approved style image → owner approves → image-to-3d with smart topology (`meshy-t2.5` for characters, `meshy-t2` for the rest) and `meshy-n1` 2K texture. | One consistent clay set at 27 credits per static asset; the image is the cheap place to steer. |
| Face targets | Ask about 10 % under the budget; owner limit 8,000 faces per model. | Smart topology overshot targets by 4–9 %. |
| Character rig | **Split parts**: planar cuts through each joint, rigid parts parented to bones, ball meshes at the shoulders, one rigid torso. T-052 ships it as one skinned mesh with 100 % weights. | Rigidify (100 % dominant bone) still stretches triangles across joints, which breaks SPEC's "zero mesh deformation". Per-triangle cuts by dominant bone give sawtooth seams. |
| Walk animation | Hand-written 4-pose walk as data on the 12 FPS stepped clock. Meshy library clips only where a pose set would be too costly to write. | The stepped Meshy walk reads as choppy motion capture, not a toy. Judged from stills; confirm in motion. |
| Scene triangle budget | 650k on screen (was 300k). | Owner decision: the full tree ring measured 630k. Confirm on real phones (T-061). |
| Hangar shell faces | 8,191 accepted over the 8,000 limit. | Owner decision; 2.4 % over. |
| Mary's shipped triangles | 9,175 accepted (7,789 raw). The 8,000-face limit applies to raw Meshy models; the shipped rig may add joint geometry. | Owner decision (2026-11-18, T-052): exact cuts at the joints and two shoulder balls add faces; within the 15k character budget. Raised to 9,732 in T-053 by the cut caps (ADR 0009), accepted by the owner 2026-11-19. |
| Spike code | Kept in `tools/spike-t051/` as reference for T-052; not built, tested or shipped. | The rig code is the hardest part to re-derive. |

## Open

- Texture size: each raw GLB carries a 2K PNG (2–4 MB). T-052 must resize and compress (KTX2) to meet the 64 MB GPU and 8 MB download budgets.
- Colour drift: gold renders orange and cream darker than the tokens; correct in materials (T-057) or by retexture.
- Retexture with a shared style image was not tested (no paid calls in the local part).
