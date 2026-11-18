import type { StationId } from '../game/stations';

/**
 * Music as data (T-018). Placeholder score for the MVP: an original 8-bar tune
 * in C major at 96 bpm. The real score is T-070. Times are in beats.
 */
export type InstrumentId =
  'pluck' | 'bell' | 'pad' | 'bass' | 'hat' | 'lead' | 'choir' | 'sleighbells' | 'marimba';

export interface Note {
  beat: number;
  dur: number;
  midi: number;
  vel?: number;
}

export interface Track {
  /** `base`, a station's layer, or a part heard only at takeoff. */
  id: 'base' | StationId | `takeoff-${string}`;
  instrument: InstrumentId;
  gain: number;
  notes: Note[];
}

export interface Score {
  bpm: number;
  beats: number;
  tracks: Track[];
}

const n = (beat: number, midi: number, dur = 1, vel = 0.8): Note => ({ beat, dur, midi, vel });

/** C F G C | Am F G C (two bars each beat-group of 4). */
const CHORDS = [
  [48, 52, 55],
  [53, 57, 60],
  [55, 59, 62],
  [48, 52, 55],
  [45, 48, 52],
  [53, 57, 60],
  [55, 59, 62],
  [48, 52, 55],
];

const MELODY: [number, number, number][] = [
  // [beat, midi, dur] — original melody.
  [0, 64, 1],
  [1, 67, 1],
  [2, 69, 1.5],
  [3.5, 67, 0.5],
  [4, 65, 1],
  [5, 69, 1],
  [6, 72, 2],
  [8, 71, 1],
  [9, 69, 1],
  [10, 67, 1],
  [11, 65, 1],
  [12, 64, 3],
  [16, 69, 1],
  [17, 72, 1],
  [18, 71, 1.5],
  [19.5, 69, 0.5],
  [20, 65, 1],
  [21, 69, 1],
  [22, 67, 2],
  [24, 65, 1],
  [25, 67, 1],
  [26, 71, 1],
  [27, 74, 1],
  [28, 72, 3],
];

function perBar(fn: (bar: number, chord: number[]) => Note[]): Note[] {
  return CHORDS.flatMap((chord, bar) => fn(bar, chord));
}

export const LOOP_SCORE: Score = {
  bpm: 96,
  beats: 32,
  tracks: [
    // Base: thin melody, slightly off-key until layers arrive.
    {
      id: 'base',
      instrument: 'pluck',
      gain: 0.5,
      notes: MELODY.map(([b, m, d]) => n(b, m, d, 0.7)),
    },
    {
      id: 'engine',
      instrument: 'bass',
      gain: 0.55,
      notes: perBar((bar, c) => [n(bar * 4, c[0]! - 12, 1.5), n(bar * 4 + 2, c[0]! - 12, 1.5)]),
    },
    {
      id: 'stabilizers',
      instrument: 'hat',
      gain: 0.25,
      notes: Array.from({ length: 64 }, (_, i) => n(i * 0.5, 90, 0.1, i % 2 ? 0.4 : 0.7)),
    },
    {
      id: 'gift-list',
      instrument: 'pad',
      gain: 0.25,
      notes: perBar((bar, c) => c.map((m) => n(bar * 4, m, 4, 0.5))),
    },
    {
      id: 'stealth',
      instrument: 'marimba',
      gain: 0.35,
      notes: perBar((bar, c) => [0, 1, 2, 3].map((k) => n(bar * 4 + k, c[k % 3]! + 12, 0.5, 0.6))),
    },
    {
      id: 'route',
      instrument: 'bell',
      gain: 0.3,
      notes: MELODY.filter((_, i) => i % 2 === 0).map(([b, m]) => n(b, m + 12, 1, 0.5)),
    },
    {
      id: 'filter',
      instrument: 'lead',
      gain: 0.25,
      notes: MELODY.map(([b, m, d]) => n(b + 0.02, m - 5, d, 0.4)),
    },
    {
      id: 'weather',
      instrument: 'choir',
      gain: 0.22,
      notes: perBar((bar, c) => [n(bar * 4, c[1]! + 12, 4, 0.5)]),
    },
    {
      id: 'comms',
      instrument: 'sleighbells',
      gain: 0.22,
      notes: Array.from({ length: 32 }, (_, i) => n(i + 0.5, 96, 0.2, 0.5)),
    },
    {
      id: 'navigation',
      instrument: 'bell',
      gain: 0.3,
      notes: perBar((bar, c) => [n(bar * 4 + 3, c[2]! + 24, 1, 0.5)]),
    },
  ],
};

/** Base-track detune in cents: off-key with no layers, in tune with all nine (curve tuned in T-070). */
export function baseDetune(layers: number): number {
  const off = 1 - Math.min(9, Math.max(0, layers)) / 9;
  return -38 * off * off;
}

/**
 * Takeoff (SPEC "Sound": the full warm tune plays only here): every layer, the
 * base in tune, plus parts the forest loop never plays: a warm choir carrying the
 * melody, a walking bass and a high bell descant. Placeholder until T-070.
 */
export const TAKEOFF_SCORE: Score = {
  bpm: 108,
  beats: LOOP_SCORE.beats,
  tracks: [
    ...LOOP_SCORE.tracks,
    {
      id: 'takeoff-choir',
      instrument: 'choir',
      gain: 0.3,
      notes: MELODY.map(([b, m, d]) => n(b, m, d, 0.6)),
    },
    {
      id: 'takeoff-walk',
      instrument: 'bass',
      gain: 0.4,
      notes: perBar((bar, c) => [0, 1, 2, 3].map((k) => n(bar * 4 + k, c[k % 3]! - 12, 0.9, 0.6))),
    },
    {
      id: 'takeoff-descant',
      instrument: 'bell',
      gain: 0.22,
      notes: MELODY.map(([b, m]) => n(b + 0.5, m + 19, 0.5, 0.45)),
    },
  ],
};
