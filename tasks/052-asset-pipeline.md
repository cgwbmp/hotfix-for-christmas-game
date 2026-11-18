# T-052 Asset pipeline

Phase: 3 · Depends on: T-051, T-006 · Spec: "Platform and tech", "Open risks" #4

## Goal
Raw generated assets become small, validated, shipped files by one command.

## Do
- `tools/assets/build.ts` using `@gltf-transform/cli`/core: dedupe, prune, weld, meshopt compression, KTX2/Basis textures (UASTC for normals if any, ETC1S for colour), resize textures to budget, strip unused attributes.
- Animation step in the pipeline: rigidify skins or split parts (the method chosen in T-051), resample clips to the target FPS, and set glTF samplers to `STEP` interpolation (three.js plays these as discrete keys). No morph targets.
- Asset manifest `src/game/assets.manifest.ts` generated from output (paths, sizes, hash for cache busting).
- `tools/check-assets.ts` (from T-006): fail CI on per-asset triangle/texture/size budgets.
- Decide raw-source storage for a public repo: Git LFS vs a release-attached archive vs only optimized files committed + sidecars. Record in an ADR (repo size, and whether raw Meshy files should be public at all).
- `assets/ASSETS.md` generated from sidecars: file, generator, Meshy plan at generation time, date. Generate only while the private-licence plan is active (T-008).
- Loader in app: `useGLTF` with meshopt decoder and KTX2 loader configured once (decoders self-hosted, no CDN — T-085).

## Acceptance
- [ ] `pnpm assets` reproducible; CI runs `check-assets`.
- [ ] No decoder or asset fetched from a third-party origin.
