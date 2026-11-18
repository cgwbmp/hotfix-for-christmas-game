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
- [ ] No third-party font/CDN requests. Puzzle readability re-checked on a phone screen.
