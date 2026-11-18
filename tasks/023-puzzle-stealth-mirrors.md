# T-023 Puzzle: stealth cloak (mirrors and beam)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Vixen), "Rules shared by every puzzle"

Station id: `stealth` · Reindeer: Vixen · System: Stealth cloak

## Puzzle
Place mirrors to bounce a beam around obstacles to a sensor.

## Design constraints
- Grid around 6×6; fixed emitter, sensor and obstacles; 3–4 mirrors in a tray; each mirror is `/` or `\` (tap a placed mirror to flip, drag to move, drag off to return to tray).
- The beam is traced live after every change, so the player sees where it goes (rules feedback, not a hint).
- Beam path computation in `logic.ts` with loop detection.
- Solved when the beam hits the sensor (using all mirrors is not required unless the design needs it).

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
- [ ] Solver/validator test proves the stage is solvable (search over mirror placements).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
