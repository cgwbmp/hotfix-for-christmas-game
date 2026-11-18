import type { SfxId } from './sfx';
import { playNote } from './synth';
import type { InstrumentId } from './score';

/** Each effect as a few notes on the synth voices (parameters, not files). T-071 refines them. */
const PATCHES: Record<SfxId, { inst: InstrumentId; notes: [number, number, number][] }> = {
  // [offset s, midi, dur s]
  buzz: {
    inst: 'bass',
    notes: [
      [0, 43, 0.08],
      [0.1, 43, 0.08],
    ],
  },
  tap: { inst: 'marimba', notes: [[0, 84, 0.1]] },
  rotate: {
    inst: 'marimba',
    notes: [
      [0, 79, 0.08],
      [0.04, 84, 0.08],
    ],
  },
  place: { inst: 'marimba', notes: [[0, 72, 0.12]] },
  pickup: { inst: 'marimba', notes: [[0, 79, 0.1]] },
  bonk: {
    inst: 'bass',
    notes: [
      [0, 40, 0.15],
      [0.08, 38, 0.2],
    ],
  },
  notYet: {
    inst: 'marimba',
    notes: [
      [0, 67, 0.12],
      [0.12, 64, 0.2],
    ],
  },
  solve: {
    inst: 'bell',
    notes: [
      [0, 72, 0.3],
      [0.1, 76, 0.3],
      [0.2, 79, 0.3],
      [0.3, 84, 0.6],
    ],
  },
  plaqueFlip: {
    inst: 'marimba',
    notes: [
      [0, 76, 0.08],
      [0.1, 81, 0.12],
    ],
  },
  hop: {
    inst: 'pluck',
    notes: [
      [0, 67, 0.1],
      [0.08, 74, 0.15],
    ],
  },
  bell0: { inst: 'bell', notes: [[0, 72, 0.6]] },
  bell1: { inst: 'bell', notes: [[0, 76, 0.6]] },
  bell2: { inst: 'bell', notes: [[0, 79, 0.6]] },
  bell3: { inst: 'bell', notes: [[0, 84, 0.6]] },
  beam: { inst: 'lead', notes: [[0, 88, 0.15]] },
  step: { inst: 'hat', notes: [[0, 90, 0.05]] },
  approve: {
    inst: 'bell',
    notes: [
      [0, 60, 0.8],
      [0, 64, 0.8],
      [0, 67, 0.8],
      [0.25, 72, 1],
    ],
  },
  reveal: {
    inst: 'bell',
    notes: [
      [0, 84, 0.4],
      [0.15, 88, 0.4],
      [0.3, 91, 0.6],
    ],
  },
};

export function playPatch(ctx: BaseAudioContext, dest: AudioNode, id: SfxId, variation = 0) {
  const p = PATCHES[id];
  const t = ctx.currentTime + 0.005;
  const cents = variation > 0 ? (Math.random() * 2 - 1) * variation * 60 : 0;
  for (const [off, midi, dur] of p.notes)
    playNote(ctx, dest, p.inst, midi, t + off, dur, 0.8, cents);
}
