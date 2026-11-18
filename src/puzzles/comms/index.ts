import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type CodeAction,
  type CodeState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<CodeState, CodeAction>({
  id: 'comms',
  initialState,
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ current: s.current, history: s.history.map((g) => ({ code: g.code })) }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
  attemptFailed: (p, n) => n.history.length > p.history.length && !isSolved(STAGE, n),
});
