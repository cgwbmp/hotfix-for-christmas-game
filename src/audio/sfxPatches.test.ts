import { describe, expect, it } from 'vitest';
import { BELLS } from './sfx';
import { PATCHES, type SfxId } from './sfxPatches';
import { renderSfx } from './synth';

const RATE = 48000;

/**
 * Loudness proxy (not LUFS): a 100 Hz two-pole highpass, since laptop and phone speakers give
 * little below it, then the loudest 50 ms RMS window in dBFS. Short windows judge a click and a
 * chime alike, the way the ear does for short sounds.
 */
function loudness(x: Float32Array): number {
  const k = 1 - Math.exp((-2 * Math.PI * 100) / RATE);
  let l1 = 0;
  let l2 = 0;
  const y = x.map((v) => {
    l1 += k * (v - l1);
    l2 += k * (l1 - l2);
    return v - l2;
  });
  const win = Math.round(0.05 * RATE);
  let best = 0;
  for (let i = 0; i + win <= Math.max(win, y.length); i += 240) {
    let s = 0;
    for (let j = i; j < i + win; j++) s += (y[j] ?? 0) ** 2;
    best = Math.max(best, s / win);
  }
  return 10 * Math.log10(best);
}

/** Power spectrum by a radix-2 FFT (zero-padded); bin i is i × RATE / n Hz. */
function spectrum(x: Float32Array): { power: Float64Array; hz: (i: number) => number } {
  let n = 1;
  while (n < x.length) n *= 2;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(x);
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) [re[i], re[j]] = [re[j]!, re[i]!];
  }
  for (let len = 2; len <= n; len *= 2) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(ang * k);
        const s = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * c - im[b]! * s;
        const xi = re[b]! * s + im[b]! * c;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
      }
  }
  const power = new Float64Array(n / 2);
  for (let i = 1; i < n / 2; i++) power[i] = re[i]! ** 2 + im[i]! ** 2;
  return { power, hz: (i) => (i * RATE) / n };
}

/** Level tiers in dBFS of the proxy above. A new hook without a tier is a type error. */
const TIERS = { soft: -30, action: -26, event: -22 } as const;
const TIER: Record<SfxId, keyof typeof TIERS> = {
  buzz: 'event',
  pop: 'action',
  typing: 'soft',
  foot0: 'soft',
  foot1: 'soft',
  enter: 'action',
  door: 'action',
  open: 'soft',
  close: 'soft',
  click: 'action',
  toggle: 'action',
  rotate: 'action',
  bell0: 'action',
  bell1: 'action',
  bell2: 'action',
  bell3: 'action',
  pickup: 'action',
  drop: 'action',
  mirror: 'action',
  flip: 'action',
  step: 'soft',
  undo: 'soft',
  bin: 'action',
  snap: 'action',
  tap: 'soft',
  guess: 'action',
  feedback: 'action',
  block: 'action',
  run: 'action',
  glide: 'soft',
  crash: 'action',
  bonk: 'action',
  notYet: 'action',
  solve: 'event',
  plaqueFlip: 'action',
  hop: 'event',
  reveal: 'event',
  approve: 'event',
  takeoff: 'event',
};

/** Stingers may ring longer; everything else stays short. */
const LONG: readonly SfxId[] = ['solve', 'reveal', 'approve', 'takeoff'];

const ids = Object.keys(PATCHES) as SfxId[];
const render = (id: SfxId) => renderSfx(PATCHES[id][1], PATCHES[id][0], RATE);

describe('sound effects (T-071)', () => {
  it.each(ids)('%s renders at its tier level, short, unclipped and soft-topped', (id) => {
    const x = render(id);
    expect(x.every(Number.isFinite)).toBe(true);
    expect(Math.abs(loudness(x) - TIERS[TIER[id]])).toBeLessThan(1);
    // Headroom for overlaps: the sfx bus (0.9) and master (1) leave this under full scale.
    expect(Math.max(...x.map(Math.abs))).toBeLessThan(0.5);
    expect(x.length / RATE).toBeLessThanOrEqual(LONG.includes(id) ? 1.6 : 0.65);
    // No harsh highs: under 2% of the energy above 6 kHz.
    const { power, hz } = spectrum(x);
    let hi = 0;
    let all = 0;
    power.forEach((p, i) => {
      all += p;
      if (hz(i) > 6000) hi += p;
    });
    expect(hi / all).toBeLessThan(0.02);
    // It ends in silence, so the cut at the buffer's end cannot click.
    expect(Math.abs(x[x.length - 1]!)).toBeLessThan(0.005);
  });

  it("gives Dancer's four pads four distinct rising pitches, at least 2.5 semitones apart (FFT bin resolution)", () => {
    const pitch = BELLS.map((id) => {
      const { power, hz } = spectrum(render(id));
      let best = 1;
      power.forEach((p, i) => {
        if (p > power[best]!) best = i;
      });
      return 12 * Math.log2(hz(best) / 440) + 69;
    });
    for (let i = 1; i < pitch.length; i++)
      expect(pitch[i]! - pitch[i - 1]!).toBeGreaterThanOrEqual(2.5);
  });

  it('every hook in the code has a patch, and every patch has a hook', () => {
    const sources = import.meta.glob<string>(
      ['/src/**/*.{ts,tsx}', '!/src/**/*.test.*', '!/src/debug/**'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    );
    const used = new Set<string>(BELLS);
    for (const [file, text] of Object.entries(sources)) {
      // A cast would bypass the SfxId type; hooks must be literal names.
      expect(text, file).not.toMatch(/as SfxId/);
      for (const call of text.matchAll(/playSfx\(([^;]*?)(?:,\s*\{[^}]*\})?\)/g))
        for (const name of call[1]!.matchAll(/'(\w+)'/g)) used.add(name[1]!);
    }
    expect([...used].filter((id) => !(id in PATCHES))).toEqual([]);
    expect(ids.filter((id) => !used.has(id))).toEqual([]);
  });
});
