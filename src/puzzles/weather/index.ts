import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  type WeatherAction,
  type WeatherState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<WeatherState, WeatherAction>({
  id: 'weather',
  initialState: () => initialState(STAGE),
  apply: (s, a) => apply(STAGE, s, a),
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ assign: s.assign }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
});
