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
- [x] axe-core (via `@axe-core/playwright`) has zero serious/critical issues on: forest HUD, phone thread, each puzzle overlay, ending card. **Done in T-089 (2026-12-01):** `tests/e2e/a11y.spec.ts`, all axe rules, on those screens and the intro card, in Chromium, WebKit and mobile-landscape: zero serious or critical after two fixes (the chat's members line 4.40 → 5.15:1; the thread's scrollable list made a Tab stop; ADR 0019, dated line). Was: **Open, moved to T-089** (owner, 2026-11-20: axe runs with the e2e suite there; not installed in T-080, which reviewed the markup by hand against WCAG 2.1 AA, see ADR 0019).
- [x] If keyboard play is approved: e2e full run passes using keyboard-only for puzzles. **Done in T-089 (2026-12-01):** `tests/e2e/full-run-keyboard.spec.ts` plays all nine puzzles with the keyboard only: the arrow cursor and Enter, and 1–4 for Dancer (the intro by Enter, approve by Tab and Enter). The other ADR 0019 keys (Delete, Backspace, Shift+arrows) are covered by `src/puzzles/keyboard.test.tsx` only; a fresh run never needs them in Chromium (165 s) and WebKit (106 s). Was: **Open, moved to T-089** (keyboard play approved and built in T-080, ADR 0019; e2e deferred to T-089 by the owner, 2026-11-20).
