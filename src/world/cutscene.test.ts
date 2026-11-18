import { describe, expect, it } from 'vitest';
import { CUTSCENE_MS, cutscenePose, harnessSlot } from './cutscene';
import { HANGARS, SLEIGH } from './layout';

describe('takeoff cutscene timeline', () => {
  it('lasts 15 s', () => {
    expect(CUTSCENE_MS).toBe(15_000);
    expect(cutscenePose(14_999).done).toBe(false);
    expect(cutscenePose(15_000).done).toBe(true);
  });

  it('starts with everyone in place and ends with the sleigh above the trees', () => {
    const start = cutscenePose(0);
    expect(start.sleigh).toMatchObject({ x: SLEIGH.centre.x, y: 0 });
    HANGARS.forEach((h, i) =>
      expect(start.reindeer[i]).toMatchObject({ x: h.reindeer.x, z: h.reindeer.z, y: 0 }),
    );
    const end = cutscenePose(15_000);
    expect(end.sleigh.y).toBeGreaterThan(10);
    for (const r of end.reindeer) expect(r.y).toBeCloseTo(end.sleigh.y);
  });

  it('every reindeer reaches its own harness slot before liftoff', () => {
    const p = cutscenePose(8_900);
    p.reindeer.forEach((r, i) => {
      const slot = harnessSlot(i);
      expect(r.x).toBeCloseTo(slot.x, 1);
      expect(r.z).toBeCloseTo(slot.z, 1);
    });
    const slots = HANGARS.map((_, i) => `${harnessSlot(i).x},${harnessSlot(i).z}`);
    expect(new Set(slots).size).toBe(HANGARS.length);
  });

  it('Santa is aboard when the sleigh lifts off', () => {
    const p = cutscenePose(12_000);
    expect(p.santa.y).toBeGreaterThan(p.sleigh.y);
  });
});
