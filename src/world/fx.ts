import type { StationId } from '../game/stations';

/**
 * One-shot world effects requested by game logic (T-029) and read by the scene
 * each frame. Times are `performance.now()` milliseconds.
 */
export const worldFx = {
  hopAt: new Map<StationId, number>(),
  plaqueFlipAt: new Map<StationId, number>(),
  plaqueAppearAt: new Map<StationId, number>(),
};

export function nowMs(): number {
  return typeof performance === 'undefined' ? 0 : performance.now();
}

/** What the scene currently shows, for tests: plaque icon and reindeer mood per station. */
export const worldDisplay = {
  plaque: new Map<StationId, 'hidden' | 'todo' | 'done'>(),
  reindeer: new Map<StationId, 'locked' | 'happy'>(),
};
