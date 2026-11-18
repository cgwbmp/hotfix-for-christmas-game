import type { MirrorStage, PlacedMirror } from './logic';

/**
 * 6×6 grid. The emitter fires east into row 1; the sensor is below column 2.
 * A crate right in front of the emitter (1,2) forces an early turn.
 *
 * The solver finds 3 layouts, all needing all three mirrors (none with fewer).
 * Intended solution: \ at (1,1), \ at (2,1), \ at (2,2): the beam drops a row,
 * runs east one cell and drops down column 2 to the sensor.
 * About 3 placements plus a few flips; 1–2 minutes.
 */
export const STAGE: MirrorStage = {
  rows: 6,
  cols: 6,
  emitterRow: 1,
  sensorCol: 2,
  mirrorCount: 3,
  crates: [
    { r: 1, c: 2 },
    { r: 3, c: 1 },
    { r: 2, c: 4 },
    { r: 4, c: 3 },
    { r: 0, c: 5 },
    { r: 5, c: 1 },
  ],
};

export const SOLUTION: readonly PlacedMirror[] = [
  { r: 1, c: 1, o: '\\' },
  { r: 2, c: 1, o: '\\' },
  { r: 2, c: 2, o: '\\' },
];
