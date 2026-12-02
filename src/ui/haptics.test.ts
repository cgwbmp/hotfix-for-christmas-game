import { describe, expect, it, vi } from 'vitest';
import { HAPTICS, pulse } from './haptics';

const nav = (extra: object = {}) =>
  ({ vibrate: vi.fn(() => true), ...extra }) as unknown as Navigator;

describe('haptics (T-062)', () => {
  it('pulses where vibrate exists, after the first touch, unless muted', () => {
    const n = nav({ userActivation: { hasBeenActive: true } });
    pulse('solve', false, n);
    expect(n.vibrate).toHaveBeenCalledWith(HAPTICS.solve);
    const muted = nav();
    pulse('tap', true, muted);
    expect(muted.vibrate).not.toHaveBeenCalled();
    const early = nav({ userActivation: { hasBeenActive: false } });
    pulse('tap', false, early);
    expect(early.vibrate).not.toHaveBeenCalled();
  });

  it('is silently absent without vibrate, and never throws', () => {
    expect(() => pulse('tap', false, undefined)).not.toThrow();
    expect(() => pulse('tap', false, {} as Navigator)).not.toThrow();
    const throwing = {
      vibrate: () => {
        throw new Error('blocked');
      },
    } as unknown as Navigator;
    expect(() => pulse('miss', false, throwing)).not.toThrow();
  });

  it('keeps every pattern short', () => {
    for (const p of Object.values(HAPTICS)) {
      const total = ([] as number[]).concat(p).reduce((a, b) => a + b, 0);
      expect(total).toBeLessThanOrEqual(250);
    }
  });
});
