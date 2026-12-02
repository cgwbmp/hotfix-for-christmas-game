# ADR 0008: Raw asset storage

Status: accepted (owner, 2026-11-18). Recorded in T-052.

## Context

The repository will be public to read (T-008, T-086). Raw Meshy output is large: each GLB carries a 2K PNG (2–4 MB, 15.3 MB for the five T-051 models), and every later asset adds more. `pnpm assets` turns it into small shipped files (about 0.9 MB for the same five). The options were Git LFS, a release-attached archive, or committing only the optimized files plus sidecars.

## Decision

- **Commit:** the optimized GLBs in `public/assets/`, each raw asset's `<name>.provenance.json`, the generated `src/game/assets.manifest.ts` and `docs/art/ASSETS.md`, and the self-hosted KTX2 transcoder in `public/decoders/basis/` (copied from three by `pnpm assets`; the WASM is 527 KB).
- **Do not commit:** raw Meshy output in `assets-src/meshy/` (GLBs, reference images, previews, `views.png` renders). It stays local and gitignored. The owner backs it up privately.
- The CLI sidecars (`*_meta.json`, `meta.json`) stay ignored as before: they hold signed download URLs.
- The T-051 spike stills in `assets-src/meshy/spike/*.png` stay committable: they are the evidence `docs/art/spike.md` links to.

## Why

- **Repo size.** The raw files would add megabytes per asset, and every rerun would add more to history. LFS adds a quota and a setup step for anyone who clones.
- **Rights.** The game's rights are all reserved (T-008). Raw generated models and reference images do not need to be public to read the source, and publishing them is a separate rights question.
- **Reproducibility.** Provenance files keep the task ids, prompts, models, plan and licence status, so every shipped file can be traced. The build is deterministic: the same raw input gives the same bytes.

## Consequences

- CI cannot run `pnpm assets`. It runs `pnpm check-assets` on the committed output: triangle and texture budgets, payload, and a manifest that matches the files.
- Rebuilding an asset needs the owner's local or backed-up raw files. Without them, `pnpm assets` stops and says so.
- `docs/art/spike.md` links to `assets-src/meshy/<asset>/views.png` renders. Those stay local, so the links work only on the owner's machine.
