# T-084 Final text and Russian proofread

Phase: 5 · Depends on: T-041, T-008 · Spec: "Messages, text and languages"

## Goal
Final EN text, and RU text proofread by the owner.

## Do
- Apply T-008 name decisions everywhere.
- Agent prepares a side-by-side EN/RU review sheet (`docs/text-review.md`) generated from the JSON files, grouped by scene, with character limits flagged.
- Owner proofreads RU and edits the sheet or files directly; agent applies edits and re-runs parity/sentence tests.
- Check for overflow in every UI element in RU at 640×360.

## Acceptance
- [ ] Owner marks RU as proofread (date in `docs/text-style.md`).
- [ ] No overflow/clipping in RU screenshots of every screen.

## Added (2026-11-20)
- Proofread the keys hint lines for all nine puzzles (`puzzle.keys.*` in `ru.json`, T-080, ADR 0019).
- Proofread the intro card's Russian lines (`intro.*` in `ru.json`, T-091, ADR 0021).
