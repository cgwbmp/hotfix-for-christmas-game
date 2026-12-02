import { renderSfx, type SfxVoice } from './synth';

/** A sound effect: its gain (levels matched in sfxPatches.test.ts) and its voices. */
type Patch = readonly [gain: number, voices: readonly SfxVoice[]];

/** A soft bell: the fundamental and two quicker inharmonic partials (×2.76, ×5.4). */
const bell = (m: number, t = 0, a = 1, d = 0.6): SfxVoice[] => [
  [0, t, m, 0, 0.002, 0, d, 4500, a],
  [0, t, m + 17.6, 0, 0.002, 0, d * 0.35, 4500, a * 0.3],
  [0, t, m + 29.2, 0, 0.001, 0, d * 0.15, 4500, a * 0.12],
];

/** Sleigh bells: short bright noise ticks with a small ring, `n` of them `gap` s apart. */
const jingle = (t: number, n: number, gap: number, a = 1): SfxVoice[] =>
  Array.from({ length: n }, (_, i): SfxVoice[] => [
    [4, t + i * gap, 124, 0, 0.002, 0, 0.05, 4500, a],
    [0, t + i * gap, 98 - (i % 3), 0, 0.002, 0, 0.08, 4500, a * 0.35],
  ]).flat();

/**
 * Every sound effect as parameters (T-071, ADR 0017). Voice fields: [wave 0 sine · 1 triangle ·
 * 2 square · 3 saw · 4 noise, start s, midi, slide semitones, attack s, hold s, decay s,
 * lowpass Hz, amplitude]. The keys are the hook names: `SfxId` derives from them.
 */
export const PATCHES = {
  // Phone
  buzz: [
    0.11,
    [
      [3, 0, 47, 0, 0.01, 0.1, 0.06, 1400, 1],
      [3, 0, 54.1, 0, 0.01, 0.1, 0.06, 1400, 0.6],
      [3, 0.22, 47, 0, 0.01, 0.1, 0.06, 1400, 1],
      [3, 0.22, 54.1, 0, 0.01, 0.1, 0.06, 1400, 0.6],
    ],
  ],
  pop: [
    0.18,
    [
      [0, 0, 74, 10, 0.003, 0, 0.09, 4000, 1],
      [1, 0, 86, 0, 0.002, 0, 0.05, 4000, 0.3],
    ],
  ],
  typing: [
    0.28,
    [
      [4, 0, 110, 0, 0.001, 0, 0.025, 2500, 1],
      [4, 0.09, 108, 0, 0.001, 0, 0.025, 2500, 0.7],
      [4, 0.2, 111, 0, 0.001, 0, 0.025, 2500, 0.85],
    ],
  ],
  // Forest
  foot0: [
    0.074,
    [
      [4, 0, 100, 0, 0.004, 0.02, 0.07, 2200, 1],
      [0, 0, 45, -3, 0.002, 0, 0.05, 2000, 0.5],
    ],
  ],
  foot1: [
    0.088,
    [
      [4, 0, 103, 0, 0.004, 0.015, 0.06, 2600, 1],
      [0, 0, 43, -3, 0.002, 0, 0.05, 2000, 0.5],
    ],
  ],
  enter: [
    0.074,
    [
      [4, 0, 70, 8, 0.05, 0.15, 0.2, 900, 1],
      [1, 0.38, 79, 0, 0.002, 0, 0.05, 3000, 0.5],
      [4, 0.38, 100, 0, 0.001, 0, 0.015, 3000, 0.4],
    ],
  ],
  door: [
    0.13,
    [
      [3, 0, 55, 5, 0.02, 0.12, 0.15, 1200, 0.5],
      [0, 0.3, 43, -2, 0.002, 0, 0.12, 2000, 1],
      [4, 0.3, 90, 0, 0.001, 0, 0.04, 1500, 0.6],
    ],
  ],
  open: [
    0.062,
    [
      [4, 0.05, 88, 20, 0.06, 0.02, 0.12, 3000, 1],
      [1, 0.17, 91, 0, 0.002, 0, 0.1, 4000, 0.25],
    ],
  ],
  close: [
    0.067,
    [
      [4, 0, 100, -18, 0.03, 0.02, 0.12, 2500, 1],
      [0, 0, 72, -5, 0.002, 0, 0.08, 3000, 0.3],
    ],
  ],
  // Interface
  click: [
    0.36,
    [
      [1, 0, 84, 0, 0.001, 0, 0.035, 4000, 1],
      [4, 0, 115, 0, 0.001, 0, 0.01, 4000, 0.3],
    ],
  ],
  toggle: [
    0.28,
    [
      [1, 0, 79, 0, 0.002, 0, 0.05, 4000, 1],
      [1, 0.06, 86, 0, 0.002, 0, 0.07, 4000, 1],
    ],
  ],
  // Puzzles
  rotate: [
    0.24,
    [
      [4, 0, 96, 0, 0.001, 0, 0.02, 3000, 0.7],
      [1, 0, 74, -2, 0.002, 0, 0.05, 3000, 1],
      [1, 0.045, 79, 0, 0.002, 0, 0.04, 3000, 0.7],
    ],
  ],
  bell0: [0.089, bell(72)],
  bell1: [0.09, bell(76)],
  bell2: [0.092, bell(79)],
  bell3: [0.095, bell(84)],
  pickup: [0.24, [[1, 0, 74, 7, 0.003, 0, 0.08, 3500, 1]]],
  drop: [
    0.15,
    [
      [0, 0, 55, -7, 0.002, 0, 0.12, 2000, 1],
      [4, 0, 84, 0, 0.002, 0, 0.05, 1500, 0.5],
      [1, 0.06, 88, 0, 0.002, 0, 0.12, 4000, 0.25],
    ],
  ],
  mirror: [0.22, [[4, 0, 110, 0, 0.001, 0, 0.008, 4500, 0.4], ...bell(91, 0, 0.6, 0.25)]],
  flip: [
    0.29,
    [
      [1, 0, 86, 5, 0.002, 0, 0.06, 4000, 0.8],
      [0, 0.04, 93, 0, 0.002, 0, 0.15, 4000, 0.5],
    ],
  ],
  step: [
    0.16,
    [
      [1, 0, 79, 0, 0.002, 0, 0.06, 3500, 1],
      [4, 0, 96, 0, 0.001, 0, 0.02, 3000, 0.4],
    ],
  ],
  undo: [
    0.17,
    [
      [1, 0, 76, -5, 0.002, 0, 0.07, 3500, 0.9],
      [4, 0, 90, 0, 0.001, 0, 0.015, 3000, 0.3],
    ],
  ],
  bin: [
    0.1,
    [
      [4, 0, 92, -10, 0.01, 0.03, 0.08, 2500, 1],
      [1, 0.08, 67, 0, 0.002, 0, 0.06, 3000, 0.6],
    ],
  ],
  snap: [
    0.26,
    [
      [4, 0, 115, 0, 0.001, 0, 0.012, 4500, 1],
      [2, 0, 60, 0, 0.001, 0, 0.04, 1500, 0.5],
      [1, 0.03, 84, 0, 0.002, 0, 0.05, 4000, 0.5],
    ],
  ],
  tap: [0.2, [[1, 0, 81, 0, 0.002, 0, 0.05, 3500, 1]]],
  guess: [
    0.076,
    [
      [0, 0, 76, 7, 0.005, 0.04, 0.06, 4000, 1],
      [0, 0.1, 83, 0, 0.005, 0.03, 0.08, 4000, 0.8],
    ],
  ],
  feedback: [
    0.31,
    [
      [1, 0.32, 88, 0, 0.002, 0, 0.08, 4000, 0.7],
      [1, 0.42, 84, 0, 0.002, 0, 0.12, 4000, 0.7],
    ],
  ],
  block: [
    0.21,
    [
      [1, 0, 67, 0, 0.002, 0, 0.07, 3000, 1],
      [4, 0, 88, 0, 0.001, 0, 0.02, 2000, 0.5],
      [0, 0, 55, 0, 0.002, 0, 0.05, 2000, 0.5],
    ],
  ],
  run: [
    0.12,
    [
      [3, 0, 60, 12, 0.05, 0.1, 0.1, 1200, 0.7],
      [1, 0, 72, 12, 0.05, 0.1, 0.1, 3000, 0.5],
    ],
  ],
  glide: [0.2, jingle(0, 1, 0, 1)],
  crash: [
    0.089,
    [
      [0, 0, 45, -8, 0.003, 0, 0.2, 2000, 1],
      [4, 0, 70, 0, 0.002, 0, 0.12, 900, 0.8],
      [1, 0.06, 67, -6, 0.002, 0, 0.15, 3000, 0.4],
    ],
  ],
  bonk: [
    0.13,
    [
      [0, 0, 52, -3, 0.003, 0, 0.12, 2000, 1],
      [1, 0, 59, -3, 0.003, 0, 0.08, 2000, 0.4],
    ],
  ],
  notYet: [
    0.16,
    [
      [1, 0.1, 67, 0, 0.003, 0, 0.1, 3000, 1],
      [1, 0.22, 64, 0, 0.003, 0, 0.18, 3000, 1],
    ],
  ],
  // Rewards and finale
  solve: [0.13, [...bell(72), ...bell(76, 0.09), ...bell(79, 0.18), ...bell(84, 0.28, 1, 0.9)]],
  plaqueFlip: [
    0.32,
    [
      [4, 0, 90, 6, 0.01, 0, 0.06, 2000, 0.6],
      [1, 0.07, 81, 0, 0.002, 0, 0.08, 3500, 0.8],
      [1, 0.14, 88, 0, 0.002, 0, 0.12, 3500, 0.6],
    ],
  ],
  hop: [
    0.13,
    [
      [0, 0, 60, 12, 0.005, 0.02, 0.15, 2500, 1],
      [0, 0.12, 91, 0, 0.002, 0, 0.3, 4000, 0.3],
    ],
  ],
  reveal: [0.16, [...bell(84, 0, 1, 0.4), ...bell(88, 0.15, 1, 0.4), ...bell(91, 0.3, 1, 0.7)]],
  approve: [
    0.083,
    [
      ...bell(60, 0, 1, 0.9),
      ...bell(64, 0, 0.8, 0.9),
      ...bell(67, 0, 0.8, 0.9),
      ...bell(72, 0.25, 1, 1),
    ],
  ],
  takeoff: [
    0.15,
    [
      [4, 0, 80, 24, 0.4, 0.4, 0.7, 2500, 0.8],
      [0, 0, 60, 12, 0.3, 0.5, 0.6, 2000, 0.3],
      ...jingle(0.1, 10, 0.12, 0.6),
    ],
  ],
} satisfies Record<string, Patch>;

export type SfxId = keyof typeof PATCHES;

const cache = new Map<string, AudioBuffer>();

/** Renders an effect once per context sample rate; later calls return the cached buffer. */
function buffer(ctx: BaseAudioContext, id: string, [gain, voices]: Patch): AudioBuffer {
  let buf = cache.get(id);
  if (buf?.sampleRate !== ctx.sampleRate) {
    const data = renderSfx(voices, gain, ctx.sampleRate);
    buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.getChannelData(0).set(data);
    cache.set(id, buf);
  }
  return buf;
}

/**
 * Renders every effect ahead of use, one per timer slice (the longest takes ~10 ms on a
 * desktop), so a first solve or approve never stalls a frame. Called once audio unlocks.
 */
export function prerenderSfx(ctx: BaseAudioContext): void {
  Object.entries(PATCHES).forEach(([id, p], i) =>
    setTimeout(() => buffer(ctx, id, p), 500 + i * 40),
  );
}

export function playPatch(ctx: BaseAudioContext, dest: AudioNode, id: SfxId, variation = 0) {
  const src = ctx.createBufferSource();
  src.buffer = buffer(ctx, id, PATCHES[id]);
  // A little random pitch so repeats don't sound mechanical (±60 cents at 1).
  if (variation > 0) src.playbackRate.value = 2 ** (((Math.random() * 2 - 1) * variation) / 20);
  src.connect(dest);
  src.start(ctx.currentTime + 0.005);
}
