import { describe, expect, it } from 'vitest';
import { addFootfall, FOOTFALLS, footprintScale, worldFx } from './fx';

describe("Mary's footfalls (T-062)", () => {
  it('keeps a capped ring of the latest, the feet either side of her centre line', () => {
    worldFx.footfalls.length = 0;
    worldFx.footfallCount = 0;
    for (let i = 0; i < FOOTFALLS * 3 + 5; i++) addFootfall(i, 0, 0, (i % 2) as 0 | 1, i);
    expect(worldFx.footfalls).toHaveLength(FOOTFALLS);
    const newest = worldFx.footfalls[(worldFx.footfallCount - 1) % FOOTFALLS]!;
    expect(newest.at).toBe(FOOTFALLS * 3 + 4);
    // Facing +z, one foot lands each side of her, 26 cm apart.
    addFootfall(0, 0, 0, 0, 0);
    addFootfall(0, 0, 0, 1, 0);
    const [a, b] = [-2, -1].map((k) => worldFx.footfalls[(worldFx.footfallCount + k) % FOOTFALLS]!);
    expect(a!.x).toBeCloseTo(-b!.x, 9);
    expect(Math.abs(a!.x - b!.x)).toBeCloseTo(0.26, 9);
    expect(a!.z).toBeCloseTo(0, 9);
  });

  it('a footprint holds, fills in two stepped poses and goes; reduced motion skips the fill', () => {
    expect(footprintScale(-0.1, false)).toBe(0);
    expect(footprintScale(0, false)).toBe(1);
    expect(footprintScale(2.9, false)).toBe(1);
    const fill = [3.05, 3.2, 3.4].map((t) => footprintScale(t, false));
    expect(fill[0]).toBeLessThan(1);
    expect(fill[1]).toBeLessThan(fill[0]!);
    expect(fill[2]).toBe(0);
    expect(footprintScale(3.05, true)).toBe(0);
    expect(footprintScale(2.9, true)).toBe(1);
  });
});
