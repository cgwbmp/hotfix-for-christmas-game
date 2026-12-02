import { describe, expect, it } from 'vitest';
import { overlapsAny, resolveCircleBox, type Box, type Vec2 } from './geometry';
import {
  CUTSCENE_MS,
  LIFT_S,
  REINDEER_GAP,
  REINDEER_RADIUS,
  SANTA_GAP,
  SANTA_RADIUS,
  cutscenePose,
  crownsOuter,
  flightShadow,
  harnessSlot,
  poseGround,
  walkRoutes,
} from './cutscene';
import { groundHeight, SNOW_HEIGHT } from './terrain';
import {
  CLEARING,
  HANGARS,
  PLAYER_RADIUS,
  REINDEER_HALF,
  SET_COLLIDERS,
  SLEIGH,
  START,
  treeRing,
} from './layout';

/** Each reindeer's spot by its hangar, as Mary's collider (layout.ts COLLIDERS). */
const SPOTS: Box[] = HANGARS.map((h) => ({ ...h.reindeer, ...REINDEER_HALF, rot: h.rot }));
/** Every 1/48 s: four samples per frame of the stepped clock. */
const samples = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * 48) + 1 }, (_, k) => (from + k / 48) * 1000);
/** What a circle at `p` with radius `r` overlaps, by index into `boxes`. */
const touching = (p: Vec2, r: number, boxes: readonly Box[]) =>
  boxes.flatMap((b, k) => (resolveCircleBox(p, r, b) ? [k] : []));

describe('takeoff cutscene timeline', () => {
  it('lasts 15 s', () => {
    expect(CUTSCENE_MS).toBe(15_000);
    expect(cutscenePose(14_999).done).toBe(false);
    expect(cutscenePose(15_000).done).toBe(true);
  });

  it('starts with everyone in place and ends with the sleigh above the trees', () => {
    const start = cutscenePose(0);
    expect(start.sleigh).toMatchObject({ x: SLEIGH.centre.x, y: 0, rotY: SLEIGH.rot });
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
      // Facing along the harness, the sleigh's front (ADR 0011: its −x).
      expect(Math.cos(r.rotY - (SLEIGH.rot - Math.PI / 2))).toBeCloseTo(1, 9);
    });
    const slots = HANGARS.map((_, i) => `${harnessSlot(i).x},${harnessSlot(i).z}`);
    expect(new Set(slots).size).toBe(HANGARS.length);
  });

  it('Santa is aboard when the sleigh lifts off, facing its front', () => {
    const p = cutscenePose(12_000);
    expect(p.santa.y).toBeGreaterThan(p.sleigh.y);
    expect(p.santa.rotY).toBeCloseTo(p.sleigh.rotY - Math.PI / 2, 9);
  });
});

describe('takeoff: the sleigh turned 180° (ADR 0022)', () => {
  it('faces into the clearing, its harness slots on free ground', () => {
    // The front (−x) points away from the tree ring, towards the clearing's middle.
    const front = { x: -Math.cos(SLEIGH.rot), z: Math.sin(SLEIGH.rot) };
    expect(front.x * -SLEIGH.centre.x + front.z * -SLEIGH.centre.z).toBeGreaterThan(0);
    HANGARS.forEach((h, i) => {
      const slot = harnessSlot(i);
      expect(overlapsAny(slot, REINDEER_RADIUS, [...SET_COLLIDERS, ...SPOTS], CLEARING), h.id).toBe(
        false,
      );
      for (let k = 0; k < i; k++) {
        const other = harnessSlot(k);
        expect(Math.hypot(slot.x - other.x, slot.z - other.z)).toBeGreaterThanOrEqual(REINDEER_GAP);
      }
    });
  });
});

describe('takeoff walks (ADR 0022)', () => {
  it('every reindeer trots clear of every set piece and the other spots, by its radius', () => {
    HANGARS.forEach((h, i) => {
      // It starts flush with its own hangar (and its prop): those only count once it is clear.
      const own = touching(h.reindeer, REINDEER_RADIUS, SET_COLLIDERS);
      let leaving = true;
      for (const ms of samples(0, LIFT_S)) {
        const r = cutscenePose(ms).reindeer[i]!;
        const hit = touching(r, REINDEER_RADIUS, SET_COLLIDERS);
        leaving &&= hit.length > 0 && hit.every((k) => own.includes(k));
        if (!leaving) expect(hit, `${h.id} at ${ms.toFixed(0)} ms`).toEqual([]);
        const spots = touching(r, REINDEER_RADIUS, SPOTS).filter((k) => k !== i);
        expect(spots, `${h.id} at ${ms.toFixed(0)} ms`).toEqual([]);
        // Inside the clearing: off the drifts and clear of the ring trees.
        const k =
          (r.x / (CLEARING.rx - REINDEER_RADIUS)) ** 2 +
          (r.z / (CLEARING.rz - REINDEER_RADIUS)) ** 2;
        expect(k, `${h.id} at ${ms.toFixed(0)} ms`).toBeLessThanOrEqual(1 + 1e-9);
      }
      expect(leaving, `${h.id} leaves its hangar`).toBe(false);
    });
  });

  it('Santa walks clear of every set piece and reindeer spot, by his radius', () => {
    // Until he boards at 8 s.
    for (const ms of samples(0, 8 - 1 / 48)) {
      const s = cutscenePose(ms).santa;
      expect(
        overlapsAny(s, SANTA_RADIUS, [...SET_COLLIDERS, ...SPOTS], CLEARING),
        `${ms.toFixed(0)} ms (${s.x}, ${s.z})`,
      ).toBe(false);
      // And a metre from every hangar (and the cloth spread beside the stealth one; T-090).
      for (const h of HANGARS)
        expect(overlapsAny(s, 1, [h.collider], { rx: 1e3, rz: 1e3 }), `${h.id} at ${ms}`).toBe(
          false,
        );
    }
  });

  it('no two reindeer trot or fly through each other, nor through Santa on foot', () => {
    for (const ms of samples(0, CUTSCENE_MS / 1000)) {
      const p = cutscenePose(ms);
      p.reindeer.forEach((a, i) => {
        if (ms < 8000)
          expect(
            Math.hypot(a.x - p.santa.x, a.z - p.santa.z),
            `Santa, ${i} at ${ms}`,
          ).toBeGreaterThanOrEqual(SANTA_GAP);
        for (const b of p.reindeer.slice(i + 1))
          expect(
            Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y),
            `${i} at ${ms.toFixed(0)} ms`,
          ).toBeGreaterThanOrEqual(REINDEER_GAP);
      });
    }
  });

  it('keeps clear of Mary at her start (a takeoff resumed after a reload starts her there)', () => {
    for (const ms of samples(0, LIFT_S)) {
      const p = cutscenePose(ms);
      for (const r of p.reindeer)
        expect(Math.hypot(r.x - START.x, r.z - START.z)).toBeGreaterThan(
          REINDEER_RADIUS + PLAYER_RADIUS,
        );
      if (ms < 8000)
        expect(Math.hypot(p.santa.x - START.x, p.santa.z - START.z)).toBeGreaterThan(
          SANTA_RADIUS + PLAYER_RADIUS,
        );
    }
  });

  it('walks pulled taut: straight legs from the walk grid, faced along the way', () => {
    const { santa, reindeer } = walkRoutes();
    for (const route of [...santa, ...reindeer]) expect(route.length).toBeLessThan(12);
    // Facing where it goes: within 60° (at a sharp corner it is half-way round it).
    HANGARS.forEach((h, i) => {
      for (const ms of samples(1, 8)) {
        const a = cutscenePose(ms).reindeer[i]!;
        const b = cutscenePose(ms + 1).reindeer[i]!;
        if (Math.hypot(b.x - a.x, b.z - a.z) < 1e-4) continue;
        const way = Math.atan2(b.x - a.x, b.z - a.z);
        expect(Math.cos(way - a.rotY), `${h.id} at ${ms.toFixed(0)}`).toBeGreaterThan(0.5);
      }
    });
  });
});

describe('takeoff flight (ADR 0022)', () => {
  // The tallest pine: 5 m at the largest scale, on the tallest variant (forestDressing.ts).
  const tallest = Math.max(...treeRing().map((t) => t.scale)) * 5 * 1.14;
  const sleighBox = SET_COLLIDERS.findIndex(
    (b) => b.x === SLEIGH.centre.x && b.z === SLEIGH.centre.z,
  );

  it('flies over the set pieces and the trees, never through them', () => {
    for (const ms of samples(LIFT_S, CUTSCENE_MS / 1000)) {
      const p = cutscenePose(ms);
      for (const m of [p.sleigh, ...p.reindeer]) {
        // Over a hangar (3.2 m and its roof props), the cabin or the pole: well above it.
        if (touching(m, REINDEER_RADIUS, SET_COLLIDERS).some((k) => k !== sleighBox))
          expect(m.y, `${ms.toFixed(0)} ms`).toBeGreaterThan(6);
        // Out over the tree ring: above the tallest pine.
        if ((m.x / CLEARING.rx) ** 2 + (m.z / CLEARING.rz) ** 2 > 0.9)
          expect(m.y, `${ms.toFixed(0)} ms`).toBeGreaterThan(tallest + 1);
      }
    }
  });

  it('flies level: Santa and the reindeer ride at the snow height the sleigh flies at', () => {
    for (const ms of samples(LIFT_S, CUTSCENE_MS / 1000)) {
      const p = cutscenePose(ms);
      // The sleigh stands, and flies, on the snow (Forest.tsx lifts it by SNOW_HEIGHT).
      expect(poseGround(p.santa.x, p.santa.z, p.santa.y)).toBe(SNOW_HEIGHT);
      for (const r of p.reindeer)
        if (r.y >= 0.5) expect(poseGround(r.x, r.z, r.y), `${ms}`).toBeCloseTo(SNOW_HEIGHT, 9);
    }
  });

  it('casts a soft drop shadow only in the air, growing and fading as it climbs', () => {
    expect(flightShadow(cutscenePose(8000).sleigh).opacity).toBe(0);
    const low = flightShadow(cutscenePose(10_500).sleigh);
    const high = flightShadow(cutscenePose(15_000).sleigh);
    expect(low.opacity).toBeGreaterThan(0);
    expect(high.size).toBeGreaterThan(low.size);
    expect(high.opacity).toBeLessThan(0.4);
    // Away from the sun (it stands at −x, +z): towards +x, −z.
    const s = cutscenePose(15_000).sleigh;
    expect(high.x).toBeGreaterThan(s.x);
    expect(high.z).toBeLessThan(s.z);
  });

  it('lays the drop shadow on the ground past the outer crowns, on the crowns over the ring (ADR 0023)', () => {
    const ring = (x: number, z: number) => Math.hypot(x / CLEARING.rx, z / CLEARING.rz);
    // Every ring tree's crown lies inside the outer edge.
    for (const t of treeRing()) expect(ring(t.x, t.z)).toBeLessThan(crownsOuter());
    // Wherever the projected point is past the crowns, the disc's height is the ground's: all round
    // the ring, and through the flight (the low sun throws it beyond the ring at the end).
    const at = (x: number, z: number) => flightShadow({ x, y: 0, z, rotY: 0 });
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 16)
      for (const k of [crownsOuter(), crownsOuter() + 0.05, crownsOuter() + 0.5]) {
        const x = Math.cos(a) * CLEARING.rx * k;
        const z = Math.sin(a) * CLEARING.rz * k;
        expect(at(x, z).y).toBe(groundHeight(x, z));
      }
    let beyond = 0;
    for (let ms = 8000; ms <= 15_000; ms += 100) {
      const f = flightShadow(cutscenePose(ms).sleigh);
      if (ring(f.x, f.z) >= crownsOuter()) {
        beyond++;
        expect(f.y, `${ms}`).toBe(groundHeight(f.x, f.z));
      }
    }
    expect(beyond).toBeGreaterThan(0);
    // Over the ring's rows the disc lies on the crowns.
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
      const x = Math.cos(a) * CLEARING.rx * 1.4;
      const z = Math.sin(a) * CLEARING.rz * 1.4;
      expect(at(x, z).y).toBeCloseTo(groundHeight(x, z) + 4.5, 6);
    }
  });

  it('turns to fly right (+x) and ends still flying right, high over the forest', () => {
    const a = cutscenePose(14_500);
    const b = cutscenePose(15_000);
    expect(b.sleigh.x - a.sleigh.x).toBeGreaterThan(1);
    expect(Math.abs(b.sleigh.z - a.sleigh.z)).toBeLessThan(0.1);
    // The sleigh's front (−x, turned) and every reindeer face +x.
    expect(-Math.cos(b.sleigh.rotY)).toBeCloseTo(1, 5);
    for (const r of b.reindeer) expect(Math.sin(r.rotY)).toBeCloseTo(1, 5);
    for (const r of b.reindeer) expect(r.x).toBeGreaterThan(b.sleigh.x);
    expect(b.sleigh.y).toBeGreaterThan(tallest + 5);
  });
});
