let ready = false;
const listeners = new Set<() => void>();

/** Called on the first frame Mary's controller runs (the forest is on screen). */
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
