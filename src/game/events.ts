/**
 * Small typed pub/sub. The flow emits game events here; the phone (T-015),
 * the script scheduler (T-016) and audio (T-018) subscribe. No UI here.
 */
export interface EventBus<E> {
  emit(event: E): void;
  subscribe(listener: (event: E) => void): () => void;
}

export function createEventBus<E>(): EventBus<E> {
  const listeners = new Set<(event: E) => void>();
  return {
    emit(event) {
      for (const listener of [...listeners]) listener(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
