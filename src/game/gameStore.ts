import { createGameStore } from './store';

/** The app's single store. Tests create their own with `createGameStore`. */
export const gameStore = createGameStore();

if (typeof window !== 'undefined') {
  // Never lose a debounced write when the tab closes or goes to the background.
  window.addEventListener('pagehide', () => gameStore.getState().flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') gameStore.getState().flush();
  });
}
