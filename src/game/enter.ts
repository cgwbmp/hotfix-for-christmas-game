import { nearestDoor, sameTarget, type DoorTarget } from '../world/proximity';
import { player } from '../world/player';
import { gameStore } from './gameStore';

/**
 * Opens what is behind a door: a hangar's puzzle (T-014) or the approve-fix
 * screen (T-030). Re-checks the door against Mary's position and the current
 * flow, because the cached target can be stale (the forest pauses under a puzzle).
 */
export function enterDoor(target: DoorTarget): void {
  const s = gameStore.getState();
  if (s.session.overlay || s.session.phoneOpen) return;
  if (!sameTarget(nearestDoor(player, s.progress.solved, s.flow), target)) return;
  if (target.kind === 'station') s.setOverlay({ kind: 'puzzle', station: target.id });
  else s.setOverlay({ kind: 'approve' });
}
