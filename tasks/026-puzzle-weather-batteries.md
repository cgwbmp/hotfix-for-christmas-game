# T-026 Puzzle: weather shield (battery distribution)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Donner), "Rules shared by every puzzle"

Station id: `weather` · Reindeer: Donner · System: Weather shield

## Puzzle
Distribute batteries so every line reaches its target charge.

## Design constraints
- 3–4 lines, each with a numeric target shown as a number AND as segment ticks. 6–8 batteries with values (1–4), shown as number + pips.
- Drag batteries onto lines; each line shows current/target and fills a gauge; exact match shows a check icon; over-charge shows a distinct "overflow" icon.
- Optionally a battery may fit only certain lines (connector shape), to create real reasoning; decide in stage design.
- Solved when every line exactly meets its target and (if designed so) all batteries are used.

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
- [ ] Solver/validator test proves the stage is solvable and has a small number of solutions (exhaustive search over assignments).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
