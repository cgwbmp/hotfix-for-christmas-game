# T-020 Puzzle: engine power (wire tiles)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Dasher), "Rules shared by every puzzle"

Station id: `engine` · Reindeer: Dasher · System: Engine power

## Puzzle
Rotate wire tiles until power flows from the battery to the engine.

## Design constraints
- Grid around 5×5 (tune), tiles: straight, corner, T, cross, empty/blocked. Click/tap rotates 90° clockwise (consider long-press or right-click for counter-clockwise only if playtests ask).
- Powered tiles show flow continuously (animated dashes + glow), so progress is visible after every rotation; powered vs unpowered must differ by more than colour (animated dashes, filled vs outline).
- Solved when a connected path links battery and engine. Dead-end branches allowed unless they make it trivial.
- Avoid stages where random clicking solves it quickly: at least ~6 tiles need a deliberate orientation.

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
- [ ] Solver/validator test proves the stage is solvable.
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
