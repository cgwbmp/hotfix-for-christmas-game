import { CLEARING, COLLIDERS, PLAYER_RADIUS, PLAYER_SPEED, START } from './layout';
import type { MoverParams, MoverState } from './movement';

export const PLAYER_PARAMS: MoverParams = {
  maxSpeed: PLAYER_SPEED,
  accel: 28,
  decel: 36,
  turnRate: 12,
  radius: PLAYER_RADIUS,
  colliders: COLLIDERS,
  bounds: CLEARING,
};

/**
 * Mary's live ground state, mutated every frame by the controller (no React re-render).
 * Never saved: a returning player starts beside the sleigh.
 */
export const player: MoverState & { hasMoved: boolean } = {
  x: START.x,
  z: START.z,
  vx: 0,
  vz: 0,
  facing: START.facing,
  hasMoved: false,
};

export function resetPlayer(): void {
  Object.assign(player, { x: START.x, z: START.z, vx: 0, vz: 0, facing: START.facing });
}

export function teleportPlayer(x: number, z: number, facing = player.facing): void {
  Object.assign(player, { x, z, vx: 0, vz: 0, facing });
}
