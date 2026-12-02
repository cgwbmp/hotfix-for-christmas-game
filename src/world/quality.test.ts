import { describe, expect, it } from 'vitest';
import { createFpsMonitor, degrade, initialQuality, shadowMapSize } from './quality';

describe('adaptive quality', () => {
  it('lowers DPR first, then turns off the soft effects, then stops', () => {
    let q = initialQuality();
    const seen: string[] = [];
    for (;;) {
      const next = degrade(q);
      if (!next) break;
      q = next;
      seen.push(q.log.at(-1) ?? '');
    }
    expect(seen).toEqual(['DPR → 1.5', 'DPR → 1', 'soft effects off']);
    expect(q).toMatchObject({ dprCap: 1, softEffects: false });
  });

  it('halves the shadow map once the soft effects are off', () => {
    expect(shadowMapSize(true)).toBe(2048);
    expect(shadowMapSize(false)).toBe(1024);
  });

  it('triggers after 3 s below 45 fps, not before', () => {
    const m = createFpsMonitor();
    const slow = 1000 / 30;
    let fired = -1;
    for (let i = 0; i < 200 && fired < 0; i++) if (m.sample(slow)) fired = i;
    expect(fired * slow).toBeGreaterThanOrEqual(2900);
    expect(fired * slow).toBeLessThan(3100);
  });

  it('never triggers at 60 fps', () => {
    const m = createFpsMonitor();
    for (let i = 0; i < 1000; i++) expect(m.sample(1000 / 60)).toBe(false);
  });

  it('ignores background-tab gaps', () => {
    const m = createFpsMonitor();
    expect(m.sample(5000)).toBe(false);
  });
});
