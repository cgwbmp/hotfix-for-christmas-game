import { describe, expect, it } from 'vitest';
import { PITCH } from './cameraState';
import { glowHalos, HALOS, HANGAR_HALOS } from './halos';
import { CABIN, HANGAR, HANGARS, worldToHangar } from './layout';
import { CABIN_MODEL, HANGAR_SHELL_MODEL, PLAQUE_MOUNT, PROP_PLACEMENTS } from './setPieces';

describe('glow halos (T-057)', () => {
  it('has one halo on the beacon and one per cabin window', () => {
    expect(HALOS).toHaveLength(1 + CABIN_MODEL.sills.length);
    const nav = HANGARS.find((h) => h.id === 'navigation')!;
    const beacon = HALOS[0]!;
    // Over the lamp, in the navigation hangar's own metres (it turns with its hangar).
    const lamp = worldToHangar(nav, beacon.at);
    expect(lamp.x).toBeCloseTo(PROP_PLACEMENTS.navigation[0].x, 6);
    expect(lamp.z).toBeCloseTo(PROP_PLACEMENTS.navigation[0].z, 6);
    // On the tower, above the ridge.
    expect(beacon.at.y).toBeGreaterThan(HANGAR_SHELL_MODEL.profile[0][1] + 1);
    for (const [i, h] of HALOS.slice(1).entries()) {
      const s = CABIN_MODEL.sills[i]!;
      expect(h.at.x - CABIN.centre.x).toBeGreaterThan(s.x[0]);
      expect(h.at.x - CABIN.centre.x).toBeLessThan(s.x[1]);
      // At the window's face, between sill and lintel (1.30..2.20 m).
      expect(h.at.z - CABIN.centre.z).toBeCloseTo(s.z[1], 6);
      expect(h.at.y).toBeGreaterThan(s.y);
      expect(h.at.y).toBeLessThan(2.2);
    }
  });

  it('faces the play camera and stands out of its light along the view ray', () => {
    const { items, colors } = glowHalos();
    expect(colors).toHaveLength(HALOS.length);
    items.forEach((it, i) => {
      const h = HALOS[i]!;
      expect(it.rotX).toBeCloseTo(-PITCH, 9);
      const dy = (it.y ?? 0) - h.at.y;
      const dz = it.z - h.at.z;
      // Towards the camera: up and towards +z, in the camera's pitch.
      expect(dy).toBeGreaterThan(0);
      expect(Math.atan2(dy, dz)).toBeCloseTo(PITCH, 9);
    });
  });

  it('has a warm halo over each hangar door (T-062), below its plaque, facing the camera', () => {
    expect(HANGAR_HALOS).toHaveLength(HANGARS.length);
    const { items } = glowHalos(HANGAR_HALOS);
    HANGAR_HALOS.forEach((h, i) => {
      const hangar = HANGARS[i]!;
      // In the hangar's own metres (the door turns with it): on its axis, at the door end, in
      // front of the barrel's arched face.
      const at = worldToHangar(hangar, h.at);
      expect(at.x).toBeCloseTo(0, 6);
      expect(at.z).toBeGreaterThan(HANGAR_SHELL_MODEL.barrelZ[1]);
      expect(at.z).toBeLessThanOrEqual(HANGAR.halfLength);
      // On screen (along the camera's up), the glow's top stays well under the plaque's centre,
      // so the plaque's faces keep their tone gap (ADR 0013). The plaque turns with the hangar:
      // its centre's world z is the turned mount's.
      const up = (y: number, z: number) => y * Math.cos(PITCH) - z * Math.sin(PITCH);
      const top = up(items[i]!.y!, items[i]!.z - hangar.centre.z) + h.height / 2;
      const plaqueZ = PLAQUE_MOUNT.z * Math.cos(hangar.rot);
      expect(top).toBeLessThan(up(PLAQUE_MOUNT.y, plaqueZ) - 0.5);
      expect(items[i]!.rotX).toBeCloseTo(-PITCH, 9);
    });
  });
});
