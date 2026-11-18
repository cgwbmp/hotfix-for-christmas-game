/**
 * Stabilizers (Dancer): watch a growing light-and-bell sequence and repeat it.
 * Pure logic. Rounds grow from `startLength` to the full sequence; a wrong
 * press replays the current round, never dropping back to the first.
 */
export const PADS = 4;

export interface SequenceStage {
  sequence: readonly number[];
  startLength: number;
}

export type Phase = 'watch' | 'input';

export interface SequenceState {
  /** Length of the current round. Solved once it passes the full sequence. */
  length: number;
  input: number[];
  phase: Phase;
  /** Increments on each wrong press, so the view can play a gentle "bonk". */
  misses: number;
}

export type SequenceAction =
  { type: 'watched' } | { type: 'press'; pad: number } | { type: 'replay' };

export function initialState(stage: SequenceStage): SequenceState {
  return { length: stage.startLength, input: [], phase: 'watch', misses: 0 };
}

export function isSolved(stage: SequenceStage, s: SequenceState): boolean {
  return s.length > stage.sequence.length;
}

export function apply(stage: SequenceStage, s: SequenceState, a: SequenceAction): SequenceState {
  if (isSolved(stage, s)) return s;
  switch (a.type) {
    case 'watched':
      return s.phase === 'watch' ? { ...s, phase: 'input', input: [] } : s;
    case 'replay':
      return { ...s, phase: 'watch', input: [] };
    case 'press': {
      if (s.phase !== 'input' || a.pad < 0 || a.pad >= PADS) return s;
      const input = [...s.input, a.pad];
      if (stage.sequence[input.length - 1] !== a.pad) {
        // Wrong: replay the current round from its start.
        return { ...s, phase: 'watch', input: [], misses: s.misses + 1 };
      }
      if (input.length < s.length) return { ...s, input };
      return { ...s, length: s.length + 1, input: [], phase: 'watch' };
    }
  }
}

export function serialize(s: SequenceState): unknown {
  return { length: s.length, misses: s.misses };
}

/** A restored round always starts by watching it again. */
export function deserialize(stage: SequenceStage, raw: unknown): SequenceState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { length, misses } = raw as { length?: unknown; misses?: unknown };
  if (!Number.isInteger(length) || (length as number) < stage.startLength) return null;
  if ((length as number) > stage.sequence.length + 1) return null;
  return {
    length: length as number,
    input: [],
    phase: 'watch',
    misses: Number.isInteger(misses) ? (misses as number) : 0,
  };
}
