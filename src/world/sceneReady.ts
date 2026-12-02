let ready = false;
const listeners = new Set<() => void>();

/**
 * Called once every model has loaded and every shader the forest needs has compiled
 * (src/world/ShaderWarmup.tsx, ADR 0027): the forest is drawn and nothing is left to compile.
 */
export function markSceneReady(): void {
  if (ready) return;
  ready = true;
  listeners.forEach((l) => l());
}

export function isSceneReady(): boolean {
  return ready;
}

export function onSceneReady(fn: () => void): () => void {
  if (ready) {
    fn();
    return () => {};
  }
  listeners.add(fn);
  return () => listeners.delete(fn);
}
