# ADR 0024: Texture edge padding

Status: proposed (T-094, 2026-12-01). The owner chose edge padding, and only padding: texture sizes, ETC1S and UASTC stay as they were.

## Context

The owner's request (2026-12-01, verbatim): "the textures on meshy models looks like cracked, how can we improve it?"

**Cause.** A Meshy texture is one 2048² atlas of hundreds of small UV islands on a black background.
- **The gutter:** Meshy paints only a thin gutter of a few texels round each island. For example, the hangar shell's atlas is 60.5 % covered by UVs and 21.5 % near-black.
- **The bleed:** `pnpm assets` resizes each atlas to 512² or 1024² and then encodes ETC1S with generated mipmaps. Each halving averages the black background into the islands' edges, so every UV seam renders as a dark line, and the cracks grow as the camera pulls back and smaller mips are sampled.
- **The workarounds so far:** earlier tasks used resolution instead. The shell stayed at 1024² because "512 showed seam bleed", and the stabilizers propeller and the pine at 512² because "256 cracked along every UV seam" (`tools/assets/config.ts`). The far pine bakes its texture into vertex colours for the same reason (ADR 0011).

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Empty texels | By UV coverage, never by colour. The coverage mask is rasterised at the atlas's own resolution from every UV triangle that samples the texture. A texel is covered when its centre lies inside a triangle (the clean-up's `rasterUv`, now exported and returning its count). A triangle too thin to hold a centre covers the texel under each of its corners. Everything else is empty. | Several models paint near-black on purpose. Mary has 35,492 covered texels below R + G + B 24, almost all in large patches of 1,700–4,500 texels bordered by near-black paint (RGB about 4–19). The reindeer has 14,189, in dark-brown patches of 1,000–4,100 texels. The rig's caps and balls and the cabin's window linings sample one texel through a zero-area UV triangle, so the corner rule keeps those texels. The thin triangles counted per atlas (1,068–1,191 per character, 21 on the cabin, of which 16 are the linings) include them, as well as slivers. |
| Shared atlases | The mask is the union over every primitive whose material uses the texture as base colour. | Snowall's camera is split into its own material and keeps the pole's atlas. A pass per primitive would wipe the other's islands. |
| Fill | Ring by ring from the islands' edges (`padImage`). Each empty texel next to filled ones takes the rounded mean of its filled 8-neighbours from earlier rings. The fill continues until the whole background is filled: 44–160 rings, depending on the atlas. | A gutter as wide as the atlas, so no mip level, down to 1×1, averages in black. Each island's edge colour runs straight out, which is what the resize and mips then blend. The fill is deterministic, and the means are taken before a ring is written, so the order inside a ring does not matter. |
| Covered texels | Untouched, byte for byte. A unit test checks this, and the build measured 0 changed covered bytes on all 15 atlases. | Padding must not alter the paint. |
| Where it runs | `padTextures()` runs in the build's common tail, after `dedup`, `prune` and `weld` and before `textureCompress`. It runs after the rig, `cleanupMesh` (tints, cut holes, split parts) and `bakeVertexColors`, on the in-memory copy. Each padded atlas is re-encoded as a lossless PNG. | It pads the final colours against the final UVs. Pieces dropped by a clean-up (the scroll's crossing arm, the dish's plate) or cut out (the cabin's window glass) no longer cover their texels, so those texels are filled too. The tint checks run earlier, on covered texels only, and still pass. Raw files in `assets-src/` are never written. |
| Kept | Texture sizes (512² and 1024²), ETC1S quality 128 with generated mipmaps, UASTC for normal maps, and the far pine's vertex-colour bake. | The owner chose padding only. |

## Consequences

- **Every textured GLB changed in its texture only.** The geometry is identical: every attribute and index array, the nodes, the skins and the materials, compared on 17 GLBs. Triangle counts are unchanged. The two untextured GLBs (`pine-far`, `weather`) are byte-identical. Two `pnpm assets` runs give the same bytes.
- **Sizes:** all 15 shrink, because ETC1S encodes the smooth fill more cheaply than black against paint. GLBs 2,523.5 → 2,415.3 KB (−108.2 KB); 3D payload 3.02 → 2.92 MB of 8; GPU textures unchanged, about 11.0 MB of 64.

  | GLB | Before | After |
  |---|---|---|
  | `characters/mary.glb` | 303.1 KB | 299.5 KB |
  | `characters/santa.glb` | 261.6 KB | 255.3 KB |
  | `characters/pip.glb` | 271.5 KB | 263.6 KB |
  | `reindeer/reindeer.glb` | 148.8 KB | 142.4 KB |
  | `hangar/shell.glb` | 279.3 KB | 271.9 KB |
  | `hangar/props/stabilizers.glb` | 102.8 KB | 90.9 KB |
  | `hangar/props/route.glb` | 100.1 KB | 91.7 KB |
  | `hangar/props/comms.glb` | 97.3 KB | 90.7 KB |
  | `hangar/props/gift-list.glb` | 85.0 KB | 74.2 KB |
  | `hangar/props/filter.glb` | 107.8 KB | 103.4 KB |
  | `hangar/props/navigation.glb` | 120.0 KB | 116.0 KB |
  | `hangar/props/weather.glb` | 30.2 KB | 30.2 KB (no texture) |
  | `trees/pine.glb` | 67.9 KB | 57.5 KB |
  | `trees/pine-far.glb` | 14.5 KB | 14.5 KB (no texture) |
  | `world/cabin.glb` | 235.3 KB | 229.4 KB |
  | `world/sleigh.glb` | 226.7 KB | 217.8 KB |
  | `world/snowall-pole.glb` | 71.5 KB | 66.5 KB |

- **Measured rim darkening.** A throwaway script measured the atlases before the resize. It box-filtered each one to the shipped size and down the mip chain. It counted the blocks that hold paint and render more than 15 % darker than the mean of their covered texels alone. Shipped size, then ½, ¼ and ⅛:
  - **Shell (1024²):** 0.1, 0.6, 7.6 and 24.1 % before; 0.0, 0.2, 0.5 and 1.2 % after.
  - **Stabilizers (512²):** 0.0, 5.1, 20.1 and 36.7 % before; 0.0, 0.0, 0.0 and 0.1 % after.
  - **Reindeer (512²):** 0.1, 5.4, 20.6 and 34.6 % before; 0.1, 0.2, 0.5 and 0.7 % after.
  - **Sleigh (1024²):** 0.0, 0.1, 6.7 and 24.9 % before; 0.0, 0.1, 0.2 and 0.6 % after.
  - **Other assets:** the rest fall the same way. The highest left is Snowall's pole, at 2.8–8.7 % from ¼ down: its navy panel islands sit next to cream ones.
- **Stills** (1280×720, SwiftShader, full quality pinned, the camera at zoom 0.35–0.4, the same framing before and after) are in `docs/art/texture-padding/`. There are seven pairs (`before-`/`after-<name>-1280x720.png`: shell, cabin, sleigh, Santa and Pip, reindeer, roof propellers, globe), plus side-by-side 3× crops (`crop-3x-<name>-before-after.png`, before on the left).
  - **The propellers:** their cracks are gone.
  - **Also cleaner:** the gold bands' orange slivers, the reindeer's face, the globe's stand and Santa's coat are much cleaner.
  - **Still life:** Pip, Mary and the reindeer idle, so their poses differ between the before and after stills. Santa is outside his door because the still holds his pose at 1.2 s of the takeoff cutscene. The crops were picked by eye on the static surfaces, not ranked.
- **What remains:**
  - **Seams between islands of different paint.** Neighbouring islands carry different baked shading: for example, the shell's red islands come in visibly different reds. Where two such islands meet on the model, a faint line stays. Its colour is Meshy's paint, not the background, so padding cannot remove it. Some of these lines are light (on the reindeer's face and the globe's stand).
  - **Straight dark lines along the shell's barrel.** They are there before and after, in the same places, and their source is not confirmed. They may be painted plank lines, or a shading mismatch between islands. They are not the background: the shell's gaps are filled, apart from the one speck below.
  - **Unpainted specks under the UVs.** A few covered texels are black background that Meshy left inside the coverage: one on the shell, one on the scroll, and a handful of 1–4-texel patches on the control box, the beacon and the cabin. They keep their bytes and seed their own small black cell of the fill: 132 texels on the shell's atlas, 846 on the scroll's. Excluding such specks from the seeds was tried in a throwaway run. It cleared those cells but changed the rim figures above by at most 0.08 points, so the fill stays purely by coverage.
  - **The smallest mips.** At ⅛ of the shipped size and below, blocks span several islands, so neighbouring islands' colours mix. This is not black.
  - **The atlas border.** UVs reach 0 and 1, and the sampler repeats, so an island on the atlas edge can blend with the fill on the opposite edge. The fill there is island colour, not black.
- **Build:** `pnpm assets` takes 42 s instead of 38 s (padding takes about 0.6–1.1 s per atlas, plus a PNG encode). The build log prints a `padding:` line per atlas: coverage, thin triangles, covered dark texels kept, and the filled share and rings.
- **The tint margin** of `tintPieces` (ADR 0012) now matters only inside coverage. Its texels in the gaps are re-filled from the tinted edges, which gives the same colour. It is kept as it is.
- **Tests:** `tools/assets/padding.test.ts` checks:
  - the coverage mask, thin and zero-area triangles, and the union over meshes;
  - no empty texel left black, filled only with island colours;
  - covered texels byte for byte, black paint included;
  - no dark rim at an island edge after a 2× downsize and the full box mip chain, with the unpadded atlas failing the same check;
  - determinism and the no-coverage error;
  - `padTextures` on two materials sharing one atlas.

## Owner questions

- **Resolution:** padding removes the reason given for two sizes, "512 showed seam bleed" (shell) and "256 cracked" (stabilizers, pine). Should a later task try the shell at 512² and the small props at 256²? That would save download and GPU memory. This task did not try it, as you asked.
- **The far pine:** it still bakes vertex colours, as ADR 0011 decided for simplification, not only for the seams. Should a textured far LOD be tried now that the gaps hold island colours? It was not tried.
- **Remaining lines:** are the faint island-to-island lines on the barrel, the reindeer's face and the globe's stand acceptable? Fixing them would mean editing the paint (in Meshy or by hand), not the pipeline.
