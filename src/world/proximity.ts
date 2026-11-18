import { createStore } from 'zustand/vanilla';
import { canEnterStations, type FlowState } from '../game/flow';
import type { StationId } from '../game/stations';
import type { Vec2 } from './geometry';
import { CABIN, DOOR_TRIGGER_RADIUS, HANGARS } from './layout';
import { plaqueState } from './plaqueRules';

export type DoorTarget = { kind: 'station'; id: StationId } | { kind: 'cabin' };

/**
 * The door Mary can enter right now, or null. Only unsolved, available hangars
 * have a button (re-entering solved ones is a T-042 question); the cabin door
 * only during the approve step. If two are in range, the nearest wins.
 */
export function nearestDoor(
  p: Vec2,
  solved: readonly StationId[],
  flow: FlowState,
  radius = DOOR_TRIGGER_RADIUS,
): DoorTarget | null {
  let best: { target: DoorTarget; d: number } | null = null;
  if (canEnterStations(flow)) {
    for (const h of HANGARS) {
      if (plaqueState(h.id, solved) !== 'todo') continue;
      const d = Math.hypot(p.x - h.door.x, p.z - h.door.z);
      if (d <= radius && (!best || d < best.d)) best = { target: { kind: 'station', id: h.id }, d };
    }
  }
  if (flow === 'approveFix') {
    const d = Math.hypot(p.x - CABIN.door.x, p.z - CABIN.door.z);
    if (d <= radius && (!best || d < best.d)) best = { target: { kind: 'cabin' }, d };
  }
  return best?.target ?? null;
}

export function sameTarget(a: DoorTarget | null, b: DoorTarget | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind !== b.kind) return false;
  return a.kind === 'cabin' || (b.kind === 'station' && a.id === b.id);
}

/** Updated by the scene when the nearest enterable door changes. */
export const proximityStore = createStore<{ target: DoorTarget | null }>()(() => ({
  target: null,
}));
