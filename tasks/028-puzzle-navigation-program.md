# T-028 Puzzle: navigation (command blocks)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Nova row), "Rules shared by every puzzle"

Station id: `navigation` · Reindeer: Nova (name redacted until solved, see T-008) · System: Navigation

## Puzzle
Order command blocks to steer the sleigh through a grid. The hardest puzzle and always the last. Target ~3 minutes (overrides the shared 1–2 minute target below).

## Design constraints
- Grid around 6×6 with obstacles (clouds, chimneys), start and goal. Blocks: forward, turn left, turn right, and one repeat/loop block if the stage needs it to fit the slot limit.
- Program has a fixed number of slots; drag blocks from a palette into slots, reorder by drag, tap to remove.
- Run button animates the sleigh step by step; the block executing is highlighted. On a crash or wrong end, the sleigh stops at that point and the failing block is marked (spec: this is rules feedback). The program stays as written.
- Speed control (1×/2×) is fine; no step-through debugger beyond that unless playtests ask.
- Stage must need the full mechanic (e.g. a loop or an exact turn sequence), so it plays as the finale puzzle.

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
- [ ] Solver/validator test proves the stage is solvable (BFS/DFS over programs within the slot limit; record the solution count).
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
