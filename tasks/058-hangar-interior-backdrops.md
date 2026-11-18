# T-058 Hangar interior backdrops (pre-rendered)

Phase: 3 · Depends on: T-057 · Spec: "How a session goes" step 4, "Look"

## Goal
Nine static clay images of hangar interiors, one per puzzle, consistent with the forest.

## Do
- Render from the T-056 interior sets with the same materials and lighting, not separate image generation, so the style matches: `tools/capture-backdrops.ts` opens a dev route `?capture=<station-id>` in headless Chromium (Playwright), loads that interior, sets its camera and high-quality settings, and saves a PNG at 2560×1440.
- Encode to AVIF + WebP fallback at 1280 and 2560 widths; `srcset` in the puzzle shell.
- Composition leaves the centre calm for the puzzle; light blur/vignette in the shell.

## Acceptance
- [ ] Re-running the script reproduces identical framing.
- [ ] Each image ≤ 300 KB (AVIF, 1280w).
