# T-019 Audio autoplay unlock

Phase: 1 · Depends on: T-018 · Spec: "How a session goes" step 1 (no title menu)

## Goal
Sound starts as soon as the browser allows, without adding a title screen.

## Do
- Create/resume the `AudioContext` on the first `pointerdown`/`keydown`/`touchend`.
- Before unlock: show a small, non-blocking speaker icon pulse near the mute button ("tap for sound" via i18n). The cold open buzz is visual-only until unlock.
- On unlock, start music at the correct layer count for the current progress; do not replay missed SFX.
- iOS: also handle the silent switch (Web Audio is muted by it; nothing to do but document) and context `interrupted` state after calls.

## Acceptance
- [ ] Playwright with autoplay policy enforced: no console errors before the first gesture; context `running` after.
- [ ] Muted setting stays muted after unlock.
