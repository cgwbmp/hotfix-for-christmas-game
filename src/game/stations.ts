import { STATION_IDS, type StationId } from './stationIds';

export { STATION_IDS, isStationId, type StationId } from './stationIds';

/** Ground-plane position in metres: x to the right, z towards the play camera. */
export interface Vec2 {
  x: number;
  z: number;
}

export interface StationDef {
  id: StationId;
  /** i18n key for the reindeer's display name. */
  reindeerKey: string;
  /** i18n key for the sleigh system name shown on the hangar label. */
  systemKey: string;
  /** Only `navigation`: the name renders as a redaction until the station is solved. */
  redactedUntilSolved: boolean;
  /** Centre of the hangar footprint. Hangar doors face +z. */
  position: Vec2;
  puzzleId: StationId;
  /** Script message id of the log fragment delivered on solve. */
  fragmentMessageId: string;
  /** Stations that must be solved before this one is available. */
  requires: readonly StationId[];
}

const OTHER_EIGHT = STATION_IDS.filter((id) => id !== 'navigation');

function def(
  id: StationId,
  reindeer: string,
  position: Vec2,
  extra: Partial<Pick<StationDef, 'redactedUntilSolved' | 'requires'>> = {},
): StationDef {
  return {
    id,
    reindeerKey: `reindeer.${reindeer}`,
    systemKey: `station.${id}`,
    redactedUntilSolved: extra.redactedUntilSolved ?? false,
    position,
    puzzleId: id,
    fragmentMessageId: `fragment.${id}`,
    requires: extra.requires ?? [],
  };
}

/** Positions follow references/world.jpeg (top row is −z). The world layout (T-010) reads these. */
export const STATIONS: readonly StationDef[] = [
  def('stabilizers', 'dancer', { x: -8, z: -8 }),
  def('gift-list', 'prancer', { x: 0, z: -10 }),
  def('stealth', 'vixen', { x: 8, z: -8 }),
  def('filter', 'cupid', { x: -13, z: 0 }),
  def('route', 'comet', { x: 0, z: 0 }),
  def('engine', 'dasher', { x: -14, z: 10 }),
  def('weather', 'donner', { x: -5, z: 11 }),
  def('comms', 'blitzen', { x: 4, z: 11 }),
  def('navigation', 'nova', { x: 13, z: 9 }, { redactedUntilSolved: true, requires: OTHER_EIGHT }),
];

const BY_ID = new Map(STATIONS.map((s) => [s.id, s]));

export function getStation(id: StationId): StationDef {
  const station = BY_ID.get(id);
  if (!station) throw new Error(`Unknown station ${id}`);
  return station;
}

export function isStationAvailable(id: StationId, solved: readonly StationId[]): boolean {
  return getStation(id).requires.every((r) => solved.includes(r));
}

export function allEightSolved(solved: readonly StationId[]): boolean {
  return OTHER_EIGHT.every((id) => solved.includes(id));
}

export type ReindeerName = { kind: 'name'; key: string } | { kind: 'redacted' };

/** The one selector every UI uses for a reindeer's name, so the redaction cannot leak. */
export function reindeerDisplayName(id: StationId, solved: readonly StationId[]): ReindeerName {
  const station = getStation(id);
  if (station.redactedUntilSolved && !solved.includes(id)) return { kind: 'redacted' };
  return { kind: 'name', key: station.reindeerKey };
}
