# T-062 Game feel pass

Phase: 3 · Depends on: T-057, T-071 · Spec: "Look", "Sound"

## Goal
The AA-level polish layer: every interaction answers with motion and sound.

## Do
- Micro-animations: button hover/press, overlay open/close transitions, plaque flips, phone buzz wiggle, puzzle piece snap, success beats. No squash-and-stretch on 3D characters or props: the style forbids mesh deformation, so 3D feedback uses held poses, snaps and small overshoot poses on the stepped clock. 2D UI animations may stay smooth (SPEC default).
- Camera: gentle look-ahead in movement direction, ease on stops.
- Footprints and snow puffs, gentle snowfall, warm light bloom on fixed hangars.
- Haptics: `navigator.vibrate` short pulses on puzzle actions/solve where supported (Android); silently absent elsewhere.
- Everything respects `prefers-reduced-motion` and the mute button.

## Acceptance
- [x] Checklist in the PR: each interaction type listed with its visual + audio response. (T-062, 2026-11-20: no PR yet, so the checklist is in [ADR 0018](../docs/decisions/0018-game-feel.md), "Interaction checklist", with the haptic response too. Awaiting the owner's answers there; e2e timing notes for T-089.)
