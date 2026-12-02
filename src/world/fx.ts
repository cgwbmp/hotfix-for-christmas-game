import type { StationId } from '../game/stations';

/**
 * One-shot world effects requested by game logic (T-029) and read by the scene
 * each frame. Times are `performance.now()` milliseconds.
 */
export const worldFx = {
  hopAt: new Map<StationId, number>(),
  plaqueFlipAt: new Map<StationId, number>(),
  plaqueAppearAt: new Map<StationId, number>(),
  /** Mary's phone buzzed in the cold open: she reacts (T-060). */
  buzzAt: null as number | null,
  /** Mary's last footfalls (T-062), a ring of FOOTFALLS: footprints and snow puffs read it. */
  footfalls: [] as Footfall[],
  /** Footfalls so far; the next one goes in slot `footfallCount % FOOTFALLS`. */
  footfallCount: 0,
};

/** One footfall: where (the foot, not her centre), which way she faced, and when (ms). */
export interface Footfall {
  x: number;
  z: number;
  facing: number;
  at: number;
}

export const FOOTFALLS = 24;
/** How far each foot lands from her centre line (m). */
const FOOT_SPACING = 0.13;

/** Mary's foot lands (a contact key of her walk, src/world/Mary.tsx); `side`: which foot. */
export function addFootfall(x: number, z: number, facing: number, side: 0 | 1, at: number): void {
  const off = side ? -FOOT_SPACING : FOOT_SPACING;
  worldFx.footfalls[worldFx.footfallCount++ % FOOTFALLS] = {
    x: x + Math.cos(facing) * off,
    z: z - Math.sin(facing) * off,
    facing,
    at,
  };
}

export function nowMs(): number {
  return typeof performance === 'undefined' ? 0 : performance.now();
}

/** What the scene currently shows, for tests: plaque icon and reindeer mood per station. */
export const worldDisplay = {
  plaque: new Map<StationId, 'hidden' | 'todo' | 'done'>(),
  reindeer: new Map<StationId, 'locked' | 'happy'>(),
};

/** A footprint holds for HOLD_S, then fresh snow fills it in two held, stepped poses (T-062). */
const PRINT_HOLD_S = 3;
const PRINT_FILL = [0.65, 0.35] as const;
/** Each fill pose is held this long (two frames of the 12 FPS clock). */
const PRINT_FILL_S = 2 / 12;

/** A footprint's size (1 fresh, 0 gone) `age` s after its footfall; reduced motion: no fill. */
export function footprintScale(age: number, reduced: boolean): number {
  if (age < 0) return 0;
  if (age < PRINT_HOLD_S) return 1;
  if (reduced) return 0;
  return PRINT_FILL[Math.floor((age - PRINT_HOLD_S) / PRINT_FILL_S)] ?? 0;
}
