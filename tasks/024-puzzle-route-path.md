# T-024 Puzzle: route map (one path through every house)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Comet), "Rules shared by every puzzle"

Station id: `route` · Reindeer: Comet · System: Route map

## Puzzle
Draw one path that visits every house once without crossing itself.

## Design constraints
- Houses on a grid (around 4×4 to 5×5 nodes, some blocked cells), fixed start at the stable. Path moves orthogonally between adjacent nodes.
- Draw by dragging; tapping a visited node rewinds the path to it; dragging back undoes one step.
- Visited houses light up and get a check icon; the path is drawn as a thick line with direction arrows.
- Solved when every house is visited exactly once (Hamiltonian path; orthogonal moves cannot cross, so "no crossing" = no revisits).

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
- [ ] Solver/validator test proves the stage is solvable (DFS over Hamiltonian paths; record the count of solutions, aim for few).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
