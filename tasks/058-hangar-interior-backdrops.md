# T-058 Hangar interior backdrops (pre-rendered)

Phase: 3 · Depends on: T-057 · Spec: "How a session goes" step 4, "Look"

## Goal
Nine static clay images of hangar interiors, one per puzzle, consistent with the forest.

## Owner decision (2026-11-20)
The owner makes the nine backdrop images in another service from prompts written for them. There are no Meshy interior sets and no render from 3D, so the capture-route bullet below no longer applies. Each image needs its service, model, date, prompt and licence terms recorded for T-008. The owner allowed headless Chromium (the Playwright library) for capture tools only; e2e tests stay skipped until T-089.

## Do
- Render from the T-056 interior sets with the same materials and lighting, not separate image generation, so the style matches: `tools/capture-backdrops.ts` opens a dev route `?capture=<station-id>` in headless Chromium (Playwright), loads that interior, sets its camera and high-quality settings, and saves a PNG at 2560×1440.
- Encode to AVIF + WebP fallback at 1280 and 2560 widths; `srcset` in the puzzle shell.
- Composition leaves the centre calm for the puzzle; light blur/vignette in the shell.

## Acceptance
- [x] Re-running the script reproduces identical framing. There is no render (owner decision above), so this now means the encoder: `pnpm backdrops` run twice gave byte-identical files (sha256 of all 36 images and `src/game/backdrops.manifest.ts`).
- [x] Each image ≤ 300 KB (AVIF, 1280w): 29.7–46.8 KB at quality 60. `pnpm backdrops` and `pnpm check-assets` fail if one is over (`docs/budgets.md`).

## Report (2026-11-20)
- Done: `pnpm backdrops` (`tools/backdrops.ts`) encodes `references/<id>.jpeg` to AVIF and WebP at 1280w and 2560w in `public/assets/backdrops/`, with a generated `src/game/backdrops.manifest.ts`. `pnpm check-assets` checks them. The puzzle shell shows a decorative `<picture>` behind each puzzle, blurred and vignetted, with the gradient as a fallback (`src/puzzles/Backdrop.tsx`, `backdrops.ts`, `puzzle.css`). URLs follow the site base. Provenance is in `docs/art/t058/backdrops.provenance.json`. Decisions are in ADR 0014. Stills (taken under the sub-path `/hotfix-for-christmas/`): `docs/art/t058/puzzle-{engine,route,navigation}-1280x720.png` and `puzzle-engine-phone-844x390.png`.
- Contrast: the cream title over the backdrop is at least 5.65:1 at its worst pixel, across all nine puzzles at both sizes. The gold focus ring on reset and close was about 1:1 on the wood floor, so it now has ink on both sides (about 6.5:1). See ADR 0014.
- Not done: the render-from-3D capture route (`tools/capture-backdrops.ts`, `?capture=`), replaced by the owner's decision. e2e: none run (owner: skip until T-089).
- Open for the owner (ADR 0014): whether to commit or ignore the nine raw JPEGs in `references/` (21 MB). Also, `prompts.md`'s delivery line does not match the delivered files.
