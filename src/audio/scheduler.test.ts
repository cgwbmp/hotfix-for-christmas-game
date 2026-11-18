import { describe, expect, it } from 'vitest';
import { createLookahead, notesInWindow, type Scheduled } from './scheduler';
import { LOOP_SCORE, TAKEOFF_SCORE, baseDetune } from './score';

describe('music scheduler', () => {
  it('keeps every track on one clock after 10 minutes, including a background-tab stall', () => {
    let clock = 0;
    const played: Scheduled[] = [];
    const s = createLookahead({ score: LOOP_SCORE, now: () => clock, play: (x) => played.push(x) });
    s.start(0.05);
    // Timer every 25 ms with jitter, plus a 40 s gap (tab hidden) at 4 minutes.
    while (clock < 600) {
      s.tick();
      clock += clock > 240 && clock < 240.03 ? 40 : 0.025 + ((clock * 7919) % 1) * 0.01;
    }
    const spb = 60 / LOOP_SCORE.bpm;
    const loop = LOOP_SCORE.beats * spb;
    for (const p of played) {
      const expected =
        0.05 + Math.round((p.time - 0.05 - p.note.beat * spb) / loop) * loop + p.note.beat * spb;
      expect(Math.abs(p.time - expected)).toBeLessThan(1e-9);
    }
    // No note was scheduled twice, and nothing from the stalled window was replayed late.
    const keys = played.map((p) => `${p.track}:${p.note.midi}:${p.time.toFixed(6)}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(played.some((p) => p.time > 241 && p.time < 279)).toBe(false);
    expect(played.some((p) => p.time > 590)).toBe(true);
  });

  it('returns notes in a window across a loop boundary', () => {
    const spb = 60 / LOOP_SCORE.bpm;
    const loop = LOOP_SCORE.beats * spb;
    const got = notesInWindow(LOOP_SCORE, 0, loop - 0.01, loop + 0.01);
    expect(got.every((g) => g.time >= loop - 0.01 && g.time < loop + 0.01)).toBe(true);
    expect(got.some((g) => Math.abs(g.time - loop) < 1e-9)).toBe(true);
  });

  it('the base track is off-key at first and in tune with all nine layers', () => {
    expect(baseDetune(0)).toBeLessThan(-30);
    expect(Math.abs(baseDetune(9))).toBeLessThan(1e-9);
    expect(baseDetune(4)).toBeGreaterThan(baseDetune(2));
  });

  it('has one base track and one track per station', () => {
    const ids = LOOP_SCORE.tracks.map((t) => t.id).sort();
    expect(ids).toEqual(
      [
        'base',
        'comms',
        'engine',
        'filter',
        'gift-list',
        'navigation',
        'route',
        'stabilizers',
        'stealth',
        'weather',
      ].sort(),
    );
  });
});

describe('takeoff arrangement', () => {
  it('has every forest layer plus parts the forest loop never plays', () => {
    const loopIds = new Set(LOOP_SCORE.tracks.map((t) => t.id));
    for (const id of loopIds) expect(TAKEOFF_SCORE.tracks.map((t) => t.id)).toContain(id);
    const extra = TAKEOFF_SCORE.tracks.filter((t) => !loopIds.has(t.id));
    expect(extra.length).toBeGreaterThanOrEqual(2);
    for (const t of extra) expect(t.notes.length).toBeGreaterThan(0);
  });
});
