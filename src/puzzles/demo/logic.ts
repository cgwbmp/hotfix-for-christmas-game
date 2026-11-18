/** The trivial `demo` puzzle (T-014): one button. Proves the shell loop end to end. */
export interface DemoState {
  presses: number;
}
export type DemoAction = { type: 'press' };

/** Three presses, so a half-done state exists to save and restore. */
export const DEMO_TARGET = 3;

export function initialState(): DemoState {
  return { presses: 0 };
}

export function apply(state: DemoState, action: DemoAction): DemoState {
  return action.type === 'press' ? { presses: state.presses + 1 } : state;
}

export function isSolved(state: DemoState): boolean {
  return state.presses >= DEMO_TARGET;
}

export function deserialize(raw: unknown): DemoState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const presses = (raw as { presses?: unknown }).presses;
  return typeof presses === 'number' && Number.isInteger(presses) && presses >= 0
    ? { presses }
    : null;
}
