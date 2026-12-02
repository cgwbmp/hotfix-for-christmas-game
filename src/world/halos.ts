import { PITCH } from './cameraState';
import type { InstanceTransform } from './Instanced';
import { CABIN, HANGAR, hangarToWorld, HANGARS } from './layout';
import { BEACON_LAMP_Y, CABIN_WINDOWS, PROP_PLACEMENTS } from './setPieces';

/** One halo: where the light is (world metres), how wide the glow, and its colour. */
export interface Halo {
  at: { x: number; y: number; z: number };
  width: number;
  height: number;
  color: string;
  /**
   * How far the halo stands out of its light towards the play camera. The camera never turns (a
   * fixed 60° pitch, src/world/cameraState.ts), so a quad tilted to face it is a billboard; moving
   * it along the view ray keeps it over the light on screen (exactly at the centre of the view, a
   * little off towards the edges) while its upper half clears the wall behind it.
   */
  lift: number;
}

export const HALOS: readonly Halo[] = (() => {
  const nav = HANGARS.find((h) => h.id === 'navigation');
  if (!nav) throw new Error('glow: no navigation hangar');
  const lamp = PROP_PLACEMENTS.navigation[0];
  return [
    {
      at: { ...hangarToWorld(nav, lamp), y: lamp.y + BEACON_LAMP_Y },
      width: 1.6,
      height: 1.6,
      color: '#c0361c',
      // Free-standing on the tower: nothing behind it to clear.
      lift: 0.3,
    },
    ...CABIN_WINDOWS.map((w) => ({
      at: { x: CABIN.centre.x + w.x, y: w.y, z: CABIN.centre.z + w.z },
      width: 2,
      height: 1.5,
      color: '#c47c3c',
      // The log wall is right behind the window.
      lift: 0.9,
    })),
  ];
})();

/**
 * Warm light at the fixed hangars (T-062): a halo over each door, one per hangar in HANGARS order,
 * shown once that hangar is solved (src/world/Glow.tsx), as if its lights had come back on. In the
 * halos' one draw call; no bloom pass (ADR 0013).
 */
export const HANGAR_HALOS: readonly Halo[] = HANGARS.map((h) => ({
  // In front of the door, which turns with its hangar; the halo itself still faces the camera.
  at: { ...hangarToWorld(h, { x: 0, z: HANGAR.halfLength - 0.1 }), y: 1.1 },
  width: 2.6,
  height: 1.8,
  color: '#a8662c',
  // Far enough out that its upper half, tilted back to the camera, clears the arch's face.
  lift: 1.8,
}));

/**
 * Nova's forehead lamp (owner, 2026-11-20): the lamp's colour, and its glow, a halo like the ones
 * above but on her head, so it moves with her (src/world/Reindeer.tsx). Additive, so kept dim.
 */
export const NOVA_LAMP = { lamp: '#ffd84a', glow: '#b08a1c', width: 0.9 };

/** The halos as instances: tilted to face the play camera, lifted towards it. */
export function glowHalos(halos: readonly Halo[] = HALOS): {
  items: InstanceTransform[];
  colors: string[];
} {
  return {
    items: halos.map((h) => ({
      x: h.at.x,
      y: h.at.y + Math.sin(PITCH) * h.lift,
      z: h.at.z + Math.cos(PITCH) * h.lift,
      rotX: -PITCH,
      sx: h.width,
      sy: h.height,
    })),
    colors: halos.map((h) => h.color),
  };
}
