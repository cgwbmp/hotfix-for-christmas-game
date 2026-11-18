# T-005 Content model and game flow state machine

Phase: 0 · Depends on: T-003 · Spec: "How a session goes", "The nine puzzles", "Cast"

## Goal
Data-driven station definitions and one explicit state machine for the story beats.

## Do
- `src/game/stations.ts`: one entry per station. **Id = sleigh system**, never the reindeer name:
  `engine` (Dasher), `stabilizers` (Dancer), `gift-list` (Prancer), `stealth` (Vixen), `route` (Comet), `filter` (Cupid), `weather` (Donner), `comms` (Blitzen), `navigation` (Nova, redacted until solved, see T-008).
  Fields: `id`, `reindeerKey` (i18n key for the display name), `redactedUntilSolved` (true only for `navigation`: everywhere the name appears, show the redaction until the station is solved — one selector `reindeerDisplayName(id, state)` used by all UI), `position`, `puzzleId`, `locked` rule (`navigation` unlocks after the other eight), `fragmentMessageId`.
- `src/game/flow.ts`: a small typed state machine (hand-written reducer is fine; no xstate unless justified in an ADR):
  `boot → coldOpen → explore → navigationUnlocked → finaleChat → approveFix → ending → ended`.
  Transitions fire on events (`coldOpenDone`, `stationSolved(id)`, `allEightSolved`, `navigationSolved`, `fixApproved`, `cutsceneDone`).
- Returning player: derive the state from saved progress (e.g. 8 solved → `navigationUnlocked`), skip the cold open (see T-017 for the exact rule).
- A message/event scheduler interface the phone (T-015) and audio (T-018) subscribe to; no UI here.

## Acceptance
- [ ] Unit tests cover every transition, including restoring from each saved progress shape.
- [ ] Solving stations in any order works; `navigation` cannot be entered before the other eight.
