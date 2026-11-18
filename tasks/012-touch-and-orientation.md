# T-012 Touch controls and orientation

Phase: 1 · Depends on: T-011 · Spec: "Platform and tech"

## Goal
Playable on a modern phone in landscape.

## Do
- Virtual joystick bottom-left, shown only on touch-capable devices (`pointer: coarse` / first touch event), analog magnitude.
- Respect safe-area insets (notch, home bar).
- Portrait: full-screen "rotate to landscape" prompt with an icon; the game pauses behind it.
- Prevent page scroll, pinch-zoom and double-tap zoom on the game surface; keep them allowed inside the phone thread scroll.
- Tap targets ≥ 44 px.
- Fullscreen request on first tap where supported (not on iOS Safari where it's unavailable for non-video elements).

## Acceptance
- [ ] Playwright mobile-landscape project (iPhone and Pixel emulation) walks to a station via simulated touch.
- [ ] Portrait shows the prompt; rotating back resumes.
- [ ] No joystick on desktop with mouse.
