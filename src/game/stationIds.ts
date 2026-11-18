/**
 * Station ids are sleigh-system names, never reindeer names (reindeer names
 * live in i18n so a rename is a text-only change).
 */
export const STATION_IDS = [
  'engine',
  'stabilizers',
  'gift-list',
  'stealth',
  'route',
  'filter',
  'weather',
  'comms',
  'navigation',
] as const;

export type StationId = (typeof STATION_IDS)[number];

export function isStationId(value: unknown): value is StationId {
  return typeof value === 'string' && (STATION_IDS as readonly string[]).includes(value);
}
