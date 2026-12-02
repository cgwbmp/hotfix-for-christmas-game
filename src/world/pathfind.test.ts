import { describe, expect, it } from 'vitest';
import { overlapsAny, type Box, type Vec2 } from './geometry';
import { CLEARING, COLLIDERS, HANGARS, PLAYER_RADIUS, START } from './layout';
import { buildGrid, findPath } from './pathfind';

/** The e2e walk helper's grid (tests/e2e/helpers/walk.ts): 0.2 m wider than Mary. */
const wide = buildGrid(PLAYER_RADIUS + 0.2, COLLIDERS, CLEARING);

/** Points just clear of each face of a box, where Mary can stand flush against it. */
function flushAround(b: Box, r: number): Vec2[] {
  const c = Math.cos(b.rot ?? 0);
  const s = Math.sin(b.rot ?? 0);
  const local = [
    { x: b.hw + r, z: 0 },
    { x: -b.hw - r, z: 0 },
    { x: 0, z: b.hd + r },
    { x: 0, z: -b.hd - r },
  ];
  return local.map((p) => ({ x: b.x + p.x * c + p.z * s, z: b.z - p.x * s + p.z * c }));
}

describe('findPath', () => {
  it('finds a route from where Mary stands flush against a collider (T-089)', () => {
    // Mary may stand 0.45 m from a wall; the helper's grid blocks cells within 0.65 m. A route
    // must still start there, from the nearest open cell.
    let checked = 0;
    for (const b of COLLIDERS)
      for (const p of flushAround(b, PLAYER_RADIUS + 0.01)) {
        if (overlapsAny(p, PLAYER_RADIUS, COLLIDERS, CLEARING)) continue;
        checked++;
        const path = findPath(wide, p, START);
        expect(path.length, JSON.stringify(p)).toBeGreaterThan(0);
        expect(path.at(-1)).toEqual(START);
      }
    expect(checked).toBeGreaterThan(40);
  });

  it('starts on open ground and never routes through a blocked cell', () => {
    const p = flushAround(HANGARS[0]!.collider, PLAYER_RADIUS + 0.01)[0]!;
    const path = findPath(wide, p, START);
    for (const q of path.slice(0, -1))
      expect(overlapsAny(q, PLAYER_RADIUS + 0.2, COLLIDERS, CLEARING), JSON.stringify(q)).toBe(
        false,
      );
  });
});
