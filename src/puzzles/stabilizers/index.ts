import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  serialize,
  type SequenceAction,
  type SequenceState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<SequenceState, SequenceAction>({
  id: 'stabilizers',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize,
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
  attemptFailed: (p, n) => n.misses > p.misses,
});
