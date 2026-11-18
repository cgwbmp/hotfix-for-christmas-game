import { prefetchPuzzles } from '../puzzles/registry';
import { onSceneReady } from '../world/sceneReady';

/** WebGL 2 is required; checked before the Canvas mounts (T-032; fuller handling in T-081). */
export function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

/** Hides the inline loader once the forest has drawn, then warms puzzle chunks on idle. */
export function finishBootWhenReady(): void {
  onSceneReady(() => {
    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('done');
      setTimeout(() => boot.remove(), 500);
    }
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500));
    idle(() => prefetchPuzzles());
  });
}

export function hideBootLoader(): void {
  document.getElementById('boot')?.remove();
}
