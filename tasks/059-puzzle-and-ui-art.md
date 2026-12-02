# T-059 Puzzle pieces, UI art and typography

Phase: 3 · Depends on: T-057 · Spec: "Look", "Messages, text and languages", "Comfort and access"

## Goal
Puzzles, phone and HUD match the clay world while staying crisp and readable.

## Do
- Puzzle sprites (wire tiles, pads, children, gifts, mirrors, houses, packets, batteries, code symbols, command blocks): render small clay objects from GLBs into a sprite atlas with a script like T-058, or use Meshy text-to-image with the bible prompt and owner approval; keep shape distinctions from the MVP (accessibility).
- Phone UI skin: generic messenger, avatars for Santa/Pip/Snowall/system rendered from the 3D characters.
- HUD icons (mute, phone, enter, arrows, markers) as SVG.
- Fonts: a rounded, friendly typeface with full Cyrillic, OFL licence, self-hosted woff2, subsetted to Latin + Cyrillic. Check text overflow in RU (usually ~20–30 % longer).
- Favicon, app icons, Open Graph image (static, made from the share render).

## Acceptance
- [x] No third-party font/CDN requests. Nunito is self-hosted (`public/assets/fonts/`, `src/app/fonts.css`), with no CDN or Google Fonts URL. Every request that was not same-origin was logged in screenshot runs: none, on the dev server (EN and RU, 1280×720 and 844×390) and on the built site under `/hotfix/` (EN at both sizes, RU at 844×390).
- [x] Puzzle readability re-checked on a phone screen: all nine at 844×390 and 2× DPR (`docs/art/t059/puzzle-*-844x390@2x.png`), plus a greyscale sheet showing the pieces still separate by shape without colour (`puzzles-greyscale-844x390.png`).

## Report (2026-11-20)
- **Sprites:** `pnpm sprites` (`tools/capture-sprites.ts`) opens the dev-only `?capture=sprites` page (`src/debug/capture/`) in headless Chromium. Each MVP glyph is rasterised element by element into clay height fields, lit with the world's clay look, and encoded as WebP with alpha: 62 sprites, 210 KB, plus `src/game/sprites.manifest.ts`. Two full runs were byte-identical. Shown through `<Clay>` over its vector fallback (`src/ui/Clay.tsx`).
- **Kept as crisp vector on top:** the engine's wires and fan; comms outlines and feedback stars; navigation arrows, path and crash badge; the stealth beam and sensor check or ring; the route's visited check and path; filter paint (multiplied over white clay); weather plugs, numbers and pips.
- **Phone:** a messenger header with the group's faces. Clay avatars come from the Santa, Pip and Mary GLBs; Snowall is its screen face; the system is a gear; the fragment card has an SVG page icon.
- **HUD icons:** `src/ui/icons.tsx`.
- **Favicon, app icons and Open Graph:** `public/favicon.svg`, `public/icons/*.png`, `public/manifest.webmanifest`, `public/og-image.jpg` (`pnpm og`). On the owner's answer the Open Graph image became title-only and language-neutral: the forest at the start with the clay emblem and no words. The manifest is fullscreen landscape (ADR 0015, accepted 2026-11-20).
- **Font:** Nunito 400/700/800, Latin + Cyrillic, 72.8 KB, with `OFL.txt` (`pnpm fonts`). The share picture and the cabin sign wait for it.
- **Russian:** no overflow found at either size, so no CSS fix was needed (ADR 0015).
- **JS:** 414.4 → 417.5 KB gzip.
- **e2e:** not run (deferred to T-089). No test id, `data-*` attribute, label or interaction changed, so no spec is expected to need changes.
- **Open for the owner:** see ADR 0015.
