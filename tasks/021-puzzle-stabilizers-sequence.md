# T-021 Puzzle: stabilizers (light-and-bell sequence)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Dancer), "Rules shared by every puzzle"

Station id: `stabilizers` · Reindeer: Dancer · System: Stabilizers

## Puzzle
Watch a growing light-and-bell sequence and repeat it.

## Design constraints
- 4 pads, each with a distinct shape/icon, position and pitch; every step shows the light AND plays the bell (works muted and for colour-blind players).
- Fixed hand-made sequence; reach length 6–7 to solve (tune at T-041).
- Playback speed calm (≥ 600 ms per step), never flashing (WCAG 2.3.1: no more than 3 flashes per second; use soft glows).
- Wrong input: gentle "bonk", then replay the **current** step from its start; the player never drops back to step 1 (spec).
- "Replay sequence" button available any time (part of the rules, not a hint).
- Input disabled during playback; clear visual state for "watch" vs "your turn".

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
- [ ] Validator test checks the fixed sequence: target length, every pad used, no pad three times in a row.
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
