import { erase } from '../types';
import {
  apply,
  deserialize,
  initialState,
  isFull,
  isSolved,
  type GiftAction,
  type GiftState,
} from './logic';
import { STAGE } from './stage';
import { MechanicLoop, View } from './View';

export default erase<GiftState, GiftAction>({
  id: 'gift-list',
  initialState: () => initialState(STAGE),
  apply,
  isSolved: (s) => isSolved(STAGE, s),
  serialize: (s) => ({ assign: s.assign }),
  deserialize: (raw) => deserialize(STAGE, raw),
  View,
  MechanicLoop,
  attemptFailed: (p, n) => isFull(n) && !isFull(p) && !isSolved(STAGE, n),
});
