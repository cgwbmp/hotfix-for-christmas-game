# T-083 Cross-browser and device QA

Phase: 5 · Depends on: T-080, T-081, T-082, T-085 · Spec: "Platform and tech"

## Goal
A full playthrough on every browser in the T-006 matrix, on real devices where possible.

## Do
- Checklist `docs/qa-checklist.md`: load, cold open, movement, each puzzle, phone, language switch, mute, reload mid-puzzle, finale, share, portrait prompt, safe areas.
- Run on: desktop Chrome, Edge, Firefox, Safari; iOS Safari (phone); Android Chrome (phone). Record device/OS/browser and result per row; unreachable combinations listed as unconfirmed.
- File bugs as tasks; fix blockers.

## Acceptance
- [ ] All rows pass or are listed with an owner-accepted exception.
