# T-041 Puzzle and flow tuning

Phase: 2 · Depends on: T-040 · Spec: "Rules shared by every puzzle", "Open risks" #2

## Goal
Soften walls without adding hints, timers or skips.

## Do
- For each flagged puzzle: change the stage (smaller grid, fewer pieces, clearer clue), the mechanic loop, or Pip's goal sentence. Keep validator tests green and update the recorded solution.
- Fix UX and text issues from round 1.
- If changes are large, repeat T-040 with 2–3 new testers (round 2).

## Acceptance
- [ ] Every flagged item either fixed or explicitly accepted by the owner with a reason.
