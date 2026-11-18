# T-025 Puzzle: naughty-or-nice filter (hidden rule)

Phase: 1 · Depends on: T-014 · Spec: "The nine puzzles" (Cupid), "Rules shared by every puzzle"

Station id: `filter` · Reindeer: Cupid · System: Naughty-or-nice filter

## Puzzle
Study what the AI sorted, find the hidden rule, sort the rest.

## Design constraints
- Items are cute "packets"/cards with 3–4 visual attributes (shape, pattern, icon, number of dots). The rule depends on attributes that are **not colour alone** (spec access rule), e.g. "has stripes AND an odd number of dots".
- ~8 pre-sorted examples in two bins (NICE / NAUGHTY with icons, not just colour), ~6 unsorted to place.
- Tie to the story lightly: Snowall sorted these; the rule is silly but consistent (nothing mean about children).
- Player drags or taps-then-bins items; a "check" button evaluates all placed items. Wrong: keep placements, show only how many are wrong? Decide: showing the count is rules feedback similar to Blitzen; showing which ones would make it trivial. Default: count only; revisit at T-041.
- Examples must rule out simpler competing rules: validator enumerates a defined set of candidate rules (single attributes, pairs with AND/OR/NOT) and checks exactly one fits all examples.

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
- [ ] Solver/validator test proves the stage is solvable and the examples admit exactly one rule from the candidate rule set.
- [ ] Test: applying the recorded solution from the initial state yields `isSolved === true`.
- [ ] Test: serialize → deserialize round-trip at several mid-puzzle states.
- [ ] Wrong attempt keeps progress (puzzle-specific test).
- [ ] e2e helper `solve<StationId>(page)` that solves it through real UI input, used by T-033.
