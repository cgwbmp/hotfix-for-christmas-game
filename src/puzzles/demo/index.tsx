import { erase, type PuzzleViewProps } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type DemoAction,
  type DemoState,
} from './logic';

function View({ dispatch, solved }: PuzzleViewProps<DemoState, DemoAction>) {
  return (
    <button
      type="button"
      className="hud-button"
      data-testid="demo-press"
      disabled={solved}
      onClick={() => dispatch({ type: 'press' })}
      style={{ fontSize: 28, padding: '20px 40px' }}
    >
      <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
        <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" />
      </svg>
    </button>
  );
}

function MechanicLoop() {
  return null;
}

export default erase({
  id: 'demo',
  initialState,
  apply,
  isSolved,
  serialize: (s: DemoState) => s,
  deserialize,
  View,
  MechanicLoop,
});
