# T-027 Puzzle: comms (4-symbol code)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Blitzen), "Rules shared by every puzzle"

Station id: `comms` · Reindeer: Blitzen · System: Comms

## Puzzle
Crack a 4-symbol code from the feedback after each guess.

## Design constraints
- Code of 4 positions from 6 symbols (shape icons, each also distinct in colour; colour never needed). Repeats: decide in stage design (no repeats is friendlier).
- Feedback per guess: count of right symbol/right place and right symbol/wrong place, shown as two different glyphs (e.g. filled star vs outline star) plus numbers.
- Full guess history visible and persisted (spec); no guess limit.
- The fixed code should be reachable by a reasonable player in ~6–8 guesses; validator runs a simple consistent-guess strategy from several openings and reports the max guesses.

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
- [ ] Solver/validator test proves the stage is solvable (and report max guesses for a consistent-guess solver).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
