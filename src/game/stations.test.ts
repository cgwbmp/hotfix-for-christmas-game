import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import { STATIONS, STATION_IDS, isStationAvailable, reindeerDisplayName } from './stations';

describe('stations', () => {
  it('has one entry per station id', () => {
    expect(STATIONS.map((s) => s.id).sort()).toEqual([...STATION_IDS].sort());
  });

  it('never uses a reindeer name as a station id', () => {
    const names = [
      'dasher',
      'dancer',
      'prancer',
      'vixen',
      'comet',
      'cupid',
      'donner',
      'blitzen',
      'nova',
      'rudolph',
    ];
    for (const id of STATION_IDS) expect(names).not.toContain(id);
  });

  it('locks navigation until the other eight are solved', () => {
    const eight = STATION_IDS.filter((id) => id !== 'navigation');
    expect(isStationAvailable('navigation', [])).toBe(false);
    expect(isStationAvailable('navigation', eight.slice(1))).toBe(false);
    expect(isStationAvailable('navigation', eight)).toBe(true);
    for (const id of eight) expect(isStationAvailable(id, [])).toBe(true);
  });

  it('redacts only the navigation reindeer, until solved', () => {
    expect(reindeerDisplayName('navigation', [])).toEqual({ kind: 'redacted' });
    expect(reindeerDisplayName('navigation', ['navigation'])).toEqual({
      kind: 'name',
      key: 'reindeer.nova',
    });
    expect(reindeerDisplayName('engine', [])).toEqual({ kind: 'name', key: 'reindeer.dasher' });
  });

  it('references i18n keys that exist', () => {
    const flat = en as Record<string, unknown>;
    for (const s of STATIONS) {
      expect(flat[s.reindeerKey], s.reindeerKey).toBeTypeOf('string');
      expect(flat[s.systemKey], s.systemKey).toBeTypeOf('string');
    }
  });
});
