import { move, type Box, type Ellipse, type Vec2 } from './geometry';

export interface MoverState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Facing angle around +y; 0 faces +z (towards the camera). */
  facing: number;
}

export interface MoverParams {
  maxSpeed: number;
  accel: number;
  decel: number;
  turnRate: number;
  radius: number;
  colliders: readonly Box[];
  bounds: Ellipse;
}

/** Fixed simulation step, decoupled from render rate (T-011). */
export const FIXED_DT = 1 / 120;

function angleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One fixed step. `input` is the desired direction with magnitude 0–1 (analog joystick).
 * Accelerates towards the target velocity and decelerates to rest: no ice skating, no instant stops.
 */
export function stepMover(s: MoverState, input: Vec2, p: MoverParams, dt: number): MoverState {
  const mag = Math.min(1, Math.hypot(input.x, input.z));
  const tx = mag > 0 ? (input.x / Math.hypot(input.x, input.z)) * mag * p.maxSpeed : 0;
  const tz = mag > 0 ? (input.z / Math.hypot(input.x, input.z)) * mag * p.maxSpeed : 0;
  const dvx = tx - s.vx;
  const dvz = tz - s.vz;
  const dv = Math.hypot(dvx, dvz);
  const rate = (mag > 0 ? p.accel : p.decel) * dt;
  let vx = tx;
  let vz = tz;
  if (dv > rate) {
    vx = s.vx + (dvx / dv) * rate;
    vz = s.vz + (dvz / dv) * rate;
  }
  const next = move(
    { x: s.x, z: s.z },
    { x: vx * dt, z: vz * dt },
    p.radius,
    p.colliders,
    p.bounds,
  );
  // Velocity follows what actually happened, so sliding along a wall keeps only the free part.
  const realVx = (next.x - s.x) / dt;
  const realVz = (next.z - s.z) / dt;
  let facing = s.facing;
  if (mag > 0.05) {
    const target = Math.atan2(tx, tz);
    const d = angleDelta(facing, target);
    const maxTurn = p.turnRate * dt;
    facing += Math.abs(d) <= maxTurn ? d : Math.sign(d) * maxTurn;
  }
  return { x: next.x, z: next.z, vx: realVx, vz: realVz, facing };
}

/** Advances by real elapsed time in fixed steps. Caps catch-up so a long stall cannot teleport. */
export function advance(
  s: MoverState,
  input: Vec2,
  p: MoverParams,
  elapsed: number,
  carry: number,
): { state: MoverState; carry: number } {
  let acc = carry + Math.min(elapsed, 0.25);
  let state = s;
  while (acc >= FIXED_DT) {
    state = stepMover(state, input, p, FIXED_DT);
    acc -= FIXED_DT;
  }
  return { state, carry: acc };
}
