import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type MirrorAction,
  type MirrorState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<MirrorState, MirrorAction>({
  id: 'stealth',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ mirrors: s.mirrors }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
});
