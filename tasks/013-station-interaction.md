# T-013 Hangar plaques, proximity and entering

Phase: 1 · Depends on: T-010, T-011, T-005 · Spec: "How a session goes" steps 2, 3, 6

## Goal
The player always knows where unsolved stations are and can enter the nearest one.

## Do
- Plaque above each hangar ("station" in code), the only in-world progress signal (SPEC "Look"): a sign board showing `!` when available and unsolved, a check when solved; `navigation` has no plaque until unlocked, then it pops in. Plaques are tilted to face the play camera, readable on phones, and sway on the stepped clock (T-011). Placeholder: a flat board with the icon; final clay model in T-056.
- Edge arrows: for each unsolved, available hangar outside the view, an arrow at the screen edge pointing to it. Hide when on screen. No minimap.
- Proximity: when Mary is within the door trigger zone of a hangar (T-010), show an "Enter hangar" button (i18n). Click/tap it or press Enter. If two are in range, pick the nearest.
- Solved stations can be re-entered? Spec is silent. Default: no button on solved stations (keeps it simple); note this as a question for the T-042 gate.
- Entering opens the puzzle overlay (T-014) and pauses movement.

## Acceptance
- [ ] Plaque and arrow states are driven only by the store; unit test for the visibility rules.
- [ ] e2e: walk to `engine`, press Enter, overlay opens.
- [ ] `navigation` shows no plaque and cannot be entered until the other eight are solved.
