import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type RouteAction,
  type RouteState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<RouteState, RouteAction>({
  id: 'route',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ path: s.path }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
});
