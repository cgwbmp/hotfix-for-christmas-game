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
  /** Centre of the hangar footprint. */
  position: Vec2;
  /**
   * The hangar's turn about +y, in radians (three.js): its door, at its own +z, faces
   * (sin rot, cos rot) on the ground. Positive turns the door towards +x.
   */
  rot: number;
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
  { x, z, deg }: Vec2 & { deg: number },
  extra: Partial<Pick<StationDef, 'redactedUntilSolved' | 'requires'>> = {},
): StationDef {
  return {
    id,
    reindeerKey: `reindeer.${reindeer}`,
    systemKey: `station.${id}`,
    redactedUntilSolved: extra.redactedUntilSolved ?? false,
    position: { x, z },
    rot: (deg * Math.PI) / 180,
    puzzleId: id,
    fragmentMessageId: `fragment.${id}`,
    requires: extra.requires ?? [],
  };
}

/**
 * Positions and turns (`deg`, the door's turn towards +x) follow references/world.jpeg, top row
 * at −z (layout from the reference, ADR 0020): the left column's doors turn right, the right
 * column's left, the middle column's a little. The world layout (T-010) reads these. The order
 * matters: it is the harness order, Nova last (src/world/cutscene.ts).
 */
export const STATIONS: readonly StationDef[] = [
  def('stabilizers', 'dancer', { x: -9.7, z: -9.2, deg: 35 }),
  def('gift-list', 'prancer', { x: 1.2, z: -13.3, deg: -8 }),
  def('stealth', 'vixen', { x: 10.4, z: -8.2, deg: -28 }),
  def('filter', 'cupid', { x: -15, z: 0.1, deg: 38 }),
  def('route', 'comet', { x: -0.8, z: -0.8, deg: 8 }),
  def('engine', 'dasher', { x: -15.4, z: 9.4, deg: 35 }),
  def('weather', 'donner', { x: -4.6, z: 11.5, deg: 14 }),
  def('comms', 'blitzen', { x: 5.4, z: 11.5, deg: -14 }),
  def(
    'navigation',
    'nova',
    { x: 16.1, z: 7.8, deg: -35 },
    {
      redactedUntilSolved: true,
      requires: OTHER_EIGHT,
    },
  ),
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
