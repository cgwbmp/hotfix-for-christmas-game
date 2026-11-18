# T-031 Share button

Phase: 1 · Depends on: T-030 · Spec: "How a session goes" step 8, "Platform and tech"

## Goal
"A share button copies the link and a picture of the player's forest."

## Do
- Render a share image: the forest from the reference angle (`references/world.jpeg`), all plaques showing checks, title in the current language, 1200×630 PNG. Render offscreen on demand; do not enable `preserveDrawingBuffer` globally.
- Mobile with Web Share Level 2 (`navigator.canShare({ files })`): share the PNG + URL.
- Desktop: write a `ClipboardItem` with `text/plain` (URL) and `image/png`; if multi-type clipboard write fails (browser support differs; verify at implementation time), copy the link and offer "Download picture".
- Toast confirming what was copied/shared.
- The URL is the canonical game URL, no tracking params.

## Acceptance
- [ ] Works (or degrades as specified) in Chromium, WebKit and Firefox in Playwright; behaviour per browser listed in the PR.
