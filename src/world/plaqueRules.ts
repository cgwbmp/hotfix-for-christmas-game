import { isStationAvailable, type StationId } from '../game/stations';

/** What a hangar's plaque shows (SPEC "Look"): the only in-world progress signal. */
export type PlaqueState = 'hidden' | 'todo' | 'done';

export function plaqueState(id: StationId, solved: readonly StationId[]): PlaqueState {
  if (solved.includes(id)) return 'done';
  return isStationAvailable(id, solved) ? 'todo' : 'hidden';
}

/** Hangars an edge arrow may point at: available and unsolved. */
export function arrowTargets(ids: readonly StationId[], solved: readonly StationId[]): StationId[] {
  return ids.filter((id) => plaqueState(id, solved) === 'todo');
}
