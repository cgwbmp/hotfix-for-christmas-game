# T-022 Puzzle: gift list (children and gifts)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Prancer), "Rules shared by every puzzle"

Station id: `gift-list` · Reindeer: Prancer · System: Gift list

## Puzzle
Match 4 children to 4 gifts from picture clues.

## Design constraints
- 4 children × 4 gifts. Clues are pictures (icons composed: child + ✔/✘ + gift, "next to", hobby icons), so they work in both languages without text. Any text on clues is optional and via i18n.
- Interaction: drag a gift onto a child, or tap gift then tap child. Grid of possible pairs with mark/unmark for player notes is a nice-to-have; decide by playtest.
- Solved when all four pairs are correct. A full but wrong assignment shows which pairs are wrong? No: that would be a hint beyond the clues. Show only "not yet" and keep the assignment.
- Clues must be non-redundant enough to need reasoning, but no more than ~5 clues.

## Shared rules (every puzzle)
- Implements the `PuzzleModule` contract from T-014 in `src/puzzles/<station-id>/`: `logic.ts` (pure, no React/three), `stage.ts` (the one hand-made stage), `View.tsx` (SVG/DOM, placeholder visuals), `MechanicLoop.tsx`, `logic.test.ts`.
- One hand-made stage, same for everyone. No random generation, difficulty options, hints, solution reveal, skip, timer, score or fail screen.
- A wrong attempt costs nothing and keeps the player's work. Reset button returns to the stage start.
- Mid-puzzle state serializes and restores exactly (close/reopen and reload).
- No information carried by colour alone or sound alone: every colour cue also has a shape, icon, pattern or label.
- Works with mouse and touch at 640×360; tap targets ≥ 44 px. Keyboard operation is added in T-080, so keep actions discrete and focusable.
- `MechanicLoop` shows how a piece moves, never the solution.
- Target: most adults solve it in 1–2 minutes. Record the intended solution and estimated move count in `stage.ts` comments.
- Placeholder visuals only (flat shapes, palette tokens). Final art is T-059.

## Shared acceptance
- [ ] Solver/validator test proves the stage is solvable and has exactly one solution (brute-force all 24 assignments).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
