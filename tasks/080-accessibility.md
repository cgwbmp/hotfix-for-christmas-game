# T-080 Accessibility pass

Phase: 5 Hardening · Depends on: T-058, T-059, T-062 · Spec: "Comfort and access"

## Goal
Meet the spec's comfort rules and a WCAG 2.1 AA bar for all non-canvas UI.

## Do
- Keyboard (pending owner approval, see TASKS.md open questions; the spec says mouse for puzzles): every puzzle operable by keyboard (arrow keys to move a cursor, Space/Enter to act); phone, overlays and buttons focusable with visible focus; Esc closes overlays.
- Screen-reader labels for UI controls and phone messages (`aria-live="polite"` for new messages). The 3D forest itself is not expected to be screen-reader playable; state that in README.
- Colour: verify no puzzle or state relies on colour alone (simulate protanopia/deuteranopia/tritanopia screenshots).
- Contrast ≥ 4.5:1 for text over backdrops (add scrims where needed).
- Motion: `prefers-reduced-motion` reduces camera motion, plaque flips and particles; no flashing anywhere (WCAG 2.3.1).
- Text: UI scales with browser zoom up to 200 % without loss of function in overlays.

## Acceptance
- [ ] axe-core (via `@axe-core/playwright`) has zero serious/critical issues on: forest HUD, phone thread, each puzzle overlay, ending card.
- [ ] If keyboard play is approved: e2e full run passes using keyboard-only for puzzles.
