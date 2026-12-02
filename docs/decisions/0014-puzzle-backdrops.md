# ADR 0014: Puzzle backdrops from the owner's images

Status: accepted (owner, 2026-11-20). The owner approved the look and accepted the i18n lint rule change (empty `alt=""` allowed) and the ink-bordered focus ring on reset and close. The nine raw JPEGs in `references/` are gitignored and stay on the owner's disk. Pip's bubble covering the right column of tiles on a phone was left as is.

## Context

T-058 planned to render the nine hangar interiors from 3D. On 2026-11-20 the owner decided to make them in another service instead, from the prompts in `docs/art/t058/prompts.md`. The owner delivered nine 2752×1536 JPEGs (about 2.3 MB each) as `references/<station-id>.jpeg`. The owner stated the service (Hydrogen), the plan (their Google subscription), the model (Nano Banana 2) and the licence terms. These are recorded in `docs/art/t058/backdrops.provenance.json`, with the owner's own words.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Raw sources | `pnpm backdrops` (`tools/backdrops.ts`) reads `references/<id>.jpeg` where the owner put it, unchanged. It fails when a source's sha256 no longer matches the provenance file. | Asked by the owner. The check stops a swapped image from shipping with stale provenance. |
| Encoding | sharp, AVIF quality 60 and WebP quality 78, both at effort 6, at 1280w and 2560w (heights 714 and 1429), no upscaling. Metadata is stripped. | Every AVIF at 1280w is 29.7–46.8 KB, far under the 300 KB budget. The shell blurs the image, so a higher quality would buy nothing. Two runs gave byte-identical files (36 images and the manifest). |
| Cache busting | A generated `src/game/backdrops.manifest.ts` holds each file's bytes, size and a 12-digit content hash. URLs carry `?v=<hash>`, as the GLBs do. | Same pattern as `assets.manifest.ts`. `pnpm check-assets` checks that the files and the manifest match. JS went from 413.3 to 414.4 KB gzip. |
| Shell | A decorative `<picture>` (`aria-hidden`, `alt=""`) offers AVIF, then WebP, each with both widths, and `sizes="(max-aspect-ratio: 43/24) 177vh, 100vw"`. It fades in once loaded. If it fails it is removed, and the old gradient shows. Puzzle CSS adds a 3 px blur (overscanned 3 %) and a vignette: a dark band at the top for the title and darker edges. | At 16:9 and 1×, `177vh` under-reports the drawn width by about 1 %. That makes the browser pick the 1280w file, not the 2560w one. The blur hides the difference. |
| Focus ring | Only on reset and close in the puzzle bar: the gold `:focus-visible` ring now sits right on the button's ink border, with a 3 px ink ring outside it (`outline-offset: 0` plus an ink `box-shadow`). Every other button keeps the old ring. | Measured over the backdrops, the old ring at 3 px offset was 1.0–1.4:1 against the light wood floor at 1280×720. On a phone, where the buttons sit at the top under the lamps, it dropped to 1.0:1 in places. Ink now borders the gold on both sides, at about 6.5:1, whatever the backdrop. |
| Lint rule | The i18n rule for text attributes now flags only literals with a non-space character (`Literal[value=/\S/]`). Before, it flagged every literal. | `alt=""` is how HTML marks an image as decorative, and it holds no text. `alt="Hi"` and `title="x"` still fail; checked with a probe file. |

Measured contrast of the cream title (`#f1e3c4`) against what is behind it: for each of the nine puzzles, at 1280×720 and at 844×390, the worst pixel behind the title box gives at least 5.65:1 (weather, phone) and the mean at least 9.5:1. All other puzzle text sits on the cards, which bring their own opaque backgrounds: the board, the buttons and Pip's phone card (checked in stills of all nine).

## Open for the owner

- **Committing the raw JPEGs.** The nine files in `references/` are untracked and not ignored: 21 MB in all. ADR 0008 keeps raw art out of git, but `references/world.jpeg` and `characters.jpeg` are committed. The choice is to commit them, or to ignore them like `assets-src/meshy/`. CI does not need them either way: `pnpm check-assets` reads only the encoded files.
- **Delivery mismatch.** `prompts.md` asked for 2560×1440 PNGs in `assets-src/backdrops/`. The owner delivered 2752×1536 JPEGs in `references/`. The provenance file notes the difference. Nobody recorded whether each prompt was used word for word, or whether the reference image was attached.
- **The task's capture route.** `tools/capture-backdrops.ts` and the `?capture=` dev route were not built: the owner's decision of 2026-11-20 replaced them.
