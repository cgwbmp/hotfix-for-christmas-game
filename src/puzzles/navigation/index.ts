import { erase } from '../types';
import { apply, deserialize, initialState, isSolved, type NavAction, type NavState } from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<NavState, NavAction>({
  id: 'navigation',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ program: s.program }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
  attemptFailed: (p, n) => n.lastRun !== null && p.lastRun === null && n.lastRun.outcome !== 'goal',
});
