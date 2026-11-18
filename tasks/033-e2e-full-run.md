# T-033 End-to-end full run

Phase: 1 · Depends on: T-009, T-012, T-017, T-020…T-028, T-030, T-031, T-032, T-007 · Spec: whole document

## Goal
A Playwright test that plays the whole game through real input, guarding every later change.

## Do
- `tests/e2e/full-run.spec.ts`: load → cold open → walk to each station (keyboard on desktop, joystick on mobile project) → solve via the per-puzzle `solve*` helpers → finale → approve → ending card.
- Mid-run reload checks: after 4 stations, reload, verify progress and a half-done puzzle are restored, player beside the sleigh.
- Language run: one pass in `ru-RU` up to the first solve, asserting no missing keys (console warning on missing key → test failure).
- Network assertion: every request goes to the same origin (spec: no tracking, no live AI).
- Console assertion: zero errors/warnings.

## Acceptance
- [ ] Green in CI on Chromium, WebKit and mobile-landscape emulation.
- [ ] Total runtime < 5 minutes in CI.
