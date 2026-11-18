import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type EngineAction,
  type EngineState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<EngineState, EngineAction>({
  id: 'engine',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ rotations: s.rotations }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
});
