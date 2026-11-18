import type { FC } from 'react';
import type { StationId } from '../game/stations';

export interface PuzzleViewProps<S, A> {
  state: S;
  dispatch(action: A): void;
  /** True during the success beat; the view should stop taking input. */
  solved: boolean;
}

/**
 * The contract every puzzle implements (T-014). Logic is pure and framework-free
 * (`logic.ts`, `stage.ts`); only `View` and `MechanicLoop` are React.
 */
export interface PuzzleModule<S, A> {
  id: StationId | 'demo';
  /** From the one hand-made stage. */
  initialState(): S;
  /** Pure. A wrong attempt costs nothing and keeps the player's work. */
  apply(state: S, action: A): S;
  isSolved(state: S): boolean;
  serialize(state: S): unknown;
  /** Null when the saved data is unusable; the shell then starts fresh. */
  deserialize(raw: unknown): S | null;
  View: FC<PuzzleViewProps<S, A>>;
  /** A looping demo of how a piece moves. Never the solution. */
  MechanicLoop: FC;
  /** Optional, for playtest stats only: did this action complete a wrong attempt? */
  attemptFailed?(prev: S, next: S): boolean;
}

/** A module with its state and action types erased, so the shell can hold any puzzle. */
export type ErasedPuzzle = PuzzleModule<unknown, unknown>;

/**
 * The one place state and action types are erased. Safe because the shell only
 * passes a module's own states and actions back into that same module.
 */
export function erase<S, A>(m: PuzzleModule<S, A>): ErasedPuzzle {
  return {
    id: m.id,
    initialState: () => m.initialState(),
    apply: (s, a) => m.apply(s as S, a as A),
    isSolved: (s) => m.isSolved(s as S),
    serialize: (s) => m.serialize(s as S),
    deserialize: (raw) => m.deserialize(raw),
    View: m.View as unknown as ErasedPuzzle['View'],
    MechanicLoop: m.MechanicLoop,
    attemptFailed: m.attemptFailed && ((p, n) => m.attemptFailed!(p as S, n as S)),
  };
}
