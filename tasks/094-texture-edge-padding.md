# T-094 Texture edge padding for the Meshy models

Phase: 3 · Depends on: T-052, T-055, T-056 · Spec: "Look"

## Goal

The owner's request (2026-12-01, verbatim): "the textures on meshy models looks like cracked, how can we improve it?" The owner chose edge padding.

## Do

- **Padding step:** in `pnpm assets`, for every textured Meshy asset, before the resize and the KTX2 encode, fill the atlas's empty texels by growing each island's edge colours outward. No black may reach an island at the shipped size or at any mip level.
  - **Empty texels:** marked by UV coverage, rasterised from the mesh's UV triangles at the source resolution, not by colour (some models paint near-black on purpose).
  - **Order:** after the clean-up steps that recolour textures (tints, cut-hole linings, `bakeVertexColors`), and their checks still pass.
  - **Deterministic** and fast enough for `pnpm assets`.
  - **Unit tests:** the coverage mask; no empty texel left black; covered texels byte for byte; no dark rim after a downscale and the mips.
- **Rebuild:** every textured GLB changes in its texture only. The geometry stays identical. Texture sizes and the ETC1S/UASTC choice stay as they are. Report the per-asset sizes. `check-assets` passes.
- **Stills:** before and after close-ups at 1280×720 (zoom about 0.35), plus 3× crops of the worst seams, in `docs/art/texture-padding/`.
- **Docs:** ADR 0024; dated lines in ADRs 0011 and 0012; `docs/budgets.md`.
- **Rules:**
  - Raw files in `assets-src/` stay untouched.
  - No e2e (the owner defers e2e to T-089).

## Acceptance

- [x] **The step:** `tools/assets/padding.ts` (`coverageMask`, `padImage`, `padTextures`) runs in the build's common tail, after the rig, clean-up, bake, `prune` and `weld` steps and before `textureCompress`.
  - **Coverage:** texel centres inside UV triangles, plus the corner texels of the triangles too thin to hold a centre (caps, balls, window linings).
  - **Shared atlases:** the union over every primitive that uses the atlas.
  - **Fill:** ring-by-ring 8-neighbour means until the whole background is filled.
- [x] **Tests:** `tools/assets/padding.test.ts`, 9 tests. The dark-rim test also fails on the unpadded atlas.
- [x] **Rebuild:** 15 GLBs changed in their texture only; `pine-far` and `weather` (no texture) are byte-identical.
  - **Geometry:** every attribute and index array, the nodes, the skins and the materials are identical, and so are the triangle counts.
  - **Determinism:** two builds give the same bytes.
  - **Size:** GLBs 2,523.5 → 2,415.3 KB; 3D payload 2.92 MB of 8; GPU textures about 11.0 MB of 64.
- [x] **Stills:** `docs/art/texture-padding/`, seven before/after pairs and seven 3× crops.
- [x] **Checks:** `pnpm check` (459 tests), `pnpm assets`, `pnpm check-assets`, `pnpm build`, `pnpm check-size` (JS 433.1 KB, unchanged).
- [x] **Docs:**
  - ADR 0024 (proposed, three owner questions);
  - the ADR 0011 and 0012 lines;
  - `docs/budgets.md`;
  - the seam-bleed comments in `tools/assets/config.ts`, now dated to before the padding.
- [ ] **Owner:** review the stills and answer ADR 0024's questions.
