import { describe, expect, it } from 'vitest';
import { STATION_IDS } from '../game/stations';
import { CABIN, HANGARS } from './layout';
import { nearestDoor } from './proximity';

const door = (id: string) => HANGARS.find((h) => h.id === id)!.door;
const EIGHT = STATION_IDS.filter((id) => id !== 'navigation');

describe('door proximity', () => {
  it('offers the hangar whose door Mary stands at', () => {
    expect(nearestDoor(door('engine'), [], 'explore')).toEqual({ kind: 'station', id: 'engine' });
  });

  it('offers nothing away from doors', () => {
    expect(nearestDoor({ x: 0, z: 8 }, [], 'explore')).toBeNull();
  });

  it('offers nothing at solved hangars', () => {
    expect(nearestDoor(door('engine'), ['engine'], 'explore')).toBeNull();
  });

  it('locks navigation until the other eight are solved', () => {
    expect(nearestDoor(door('navigation'), [], 'explore')).toBeNull();
    expect(nearestDoor(door('navigation'), EIGHT, 'navigationUnlocked')).toEqual({
      kind: 'station',
      id: 'navigation',
    });
  });

  it('offers no hangar during the cold open or the finale', () => {
    expect(nearestDoor(door('engine'), [], 'coldOpen')).toBeNull();
    expect(nearestDoor(door('engine'), [], 'approveFix')).toBeNull();
  });

  it('offers the cabin door only in the approve step', () => {
    expect(nearestDoor(CABIN.door, STATION_IDS, 'approveFix')).toEqual({ kind: 'cabin' });
    expect(nearestDoor(CABIN.door, STATION_IDS, 'finaleChat')).toBeNull();
  });

  it('picks the nearest when two are in range', () => {
    const a = door('weather');
    const b = door('comms');
    const between = { x: a.x + (b.x - a.x) * 0.4, z: a.z };
    expect(nearestDoor(between, [], 'explore', 10)).toEqual({ kind: 'station', id: 'weather' });
  });
});
