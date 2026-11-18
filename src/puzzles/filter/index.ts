import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type FilterAction,
  type FilterState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<FilterState, FilterAction>({
  id: 'filter',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ placed: s.placed, wrong: s.wrong }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
  attemptFailed: (p, n) => n.wrong !== null && n.wrong > 0 && p.wrong === null,
});
