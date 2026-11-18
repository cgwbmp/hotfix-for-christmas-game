import { useStore } from 'zustand';
import { gameStore } from './gameStore';
import type { GameState } from './store';

export function useGame<T>(selector: (state: GameState) => T): T {
  return useStore(gameStore, selector);
}
