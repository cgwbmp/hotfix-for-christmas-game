# T-014 Puzzle shell and puzzle module contract

Phase: 1 · Depends on: T-003, T-004, T-013, T-015 · Spec: "How a session goes" steps 4–5, "Rules shared by every puzzle"

## Goal
One overlay framework so each puzzle task only writes its logic, stage and view.

## Do
- Module contract in `src/puzzles/types.ts`:
  ```ts
  interface PuzzleModule<S, A> {
    id: StationId
    initialState(): S          // from the hand-made stage
    apply(state: S, action: A): S   // pure
    isSolved(state: S): boolean
    serialize(s: S): unknown; deserialize(raw: unknown): S | null
    View: React.FC<{ state: S; dispatch(a: A): void; solved: boolean }>
    MechanicLoop: React.FC     // looping "how a piece moves" animation, never the solution
  }
  ```
- Overlay: full-screen layer over the forest with the hangar-interior backdrop (placeholder gradient + hangar name until T-058), the puzzle centred, a close button (keeps progress), a reset button (with confirm), the mechanic loop shown on first open and replayable via a small "?" — this is a rules demo, not a hint.
- On open: Pip's goal sentence is sent to the phone as a preview bubble (T-015).
- Every action → state saved via T-003 (debounced). Close + reopen restores exactly.
- On solve: short success beat (≥ 1 s, can't be missed), then close overlay and fire `stationSolved` (T-029 handles the reward).
- No timer, score, hint, skip or fail screen anywhere in the shell.
- Layout works from 640×360 (phone landscape) to 4K; puzzle area scales, minimum tap target 44 px.
- Pointer events unify mouse and touch. Keyboard operation per puzzle is added in T-080; the shell provides focus management (focus trap, Esc closes).

## Acceptance
- [ ] A trivial `demo` puzzle (one button) proves the loop: open → Pip message on the phone → solve → success beat → overlay closes → `stationSolved` fired with the right id. (The visible reward is T-029.)
- [ ] Progress survives close/reopen and page reload.
