import { useFrame } from '@react-three/fiber';
import { gameStore } from '../game/gameStore';
import { player } from './player';
import { nearestDoor, proximityStore, sameTarget } from './proximity';

/** Inside the Canvas: publishes the enterable door Mary is next to (only on change). */
export function ProximityWatcher() {
  useFrame(() => {
    const s = gameStore.getState();
    const target =
      s.session.overlay || s.session.phoneOpen
        ? null
        : nearestDoor(player, s.progress.solved, s.flow);
    if (!sameTarget(target, proximityStore.getState().target)) proximityStore.setState({ target });
  });
  return null;
}
