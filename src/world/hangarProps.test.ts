import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import {
  beaconShadow,
  drapeOverRoof,
  enginePipes,
  filterHatch,
  plaqueSign,
  propellerShadow,
  ROOF_HALF_ARC,
  roofAt,
  roofHeight,
  stealthCloth,
} from './hangarProps';
import { DOOR_TRIGGER_RADIUS, HANGAR, HANGARS, REINDEER_HALF, worldToHangar } from './layout';
import { PALETTE } from './palette';
import { HANGAR_SHELL_MODEL } from './setPieces';

const RIDGE = HANGAR_SHELL_MODEL.profile[0][1];
const FOOT = HANGAR_SHELL_MODEL.profile.at(-1)![0];

const triangles = (g: BufferGeometry) =>
  (g.index ? g.index.count : g.getAttribute('position').count) / 3;

function points(g: BufferGeometry) {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) }));
}

/** Inside the red barrel (between its end faces, under its measured roof), with a tolerance. */
const insideBarrel = (q: { x: number; y: number; z: number }, tol: number) =>
  Math.abs(q.z) < HANGAR_SHELL_MODEL.barrelZ[1] &&
  Math.abs(q.x) < FOOT - tol &&
  q.y > 0.05 &&
  q.y < roofHeight(q.x) - tol;

// The reindeer and the door zone in a hangar's own metres (the same for all nine).
const h = HANGARS[0]!;
const reindeer = worldToHangar(h, h.reindeer);
const door = worldToHangar(h, h.door);
const inReindeer = (q: { x: number; z: number }) =>
  Math.abs(q.x - reindeer.x) < REINDEER_HALF.hw && Math.abs(q.z - reindeer.z) < REINDEER_HALF.hd;
const inDoorZone = (q: { x: number; z: number }) =>
  Math.hypot(q.x - door.x, q.z - door.z) < DOOR_TRIGGER_RADIUS;

describe('the hangar roof curve (T-056)', () => {
  it('runs from the left foot over the measured ridge to the right foot', () => {
    expect(roofAt(0).y).toBeCloseTo(RIDGE, 2);
    expect(roofAt(0).ny).toBeCloseTo(1, 3);
    for (const s of [-ROOF_HALF_ARC, ROOF_HALF_ARC]) {
      expect(roofAt(s).y).toBeCloseTo(0, 2);
      expect(Math.abs(roofAt(s).x)).toBeCloseTo(FOOT, 2);
    }
    // Every measured point lies on it.
    for (const [x, y] of HANGAR_SHELL_MODEL.profile) expect(roofHeight(x)).toBeCloseTo(y, 6);
    // The right side's normal points out and down the slope.
    const side = roofAt(ROOF_HALF_ARC * 0.6);
    expect(side.nx).toBeGreaterThan(0.5);
  });

  it('lays a flat strip on the roof, keeping its height along the normal', () => {
    const g = new BufferGeometry();
    const xs = [0, 0.5, 1, 1.5, 2];
    g.setAttribute(
      'position',
      new Float32BufferAttribute(
        xs.flatMap((x) => [x, 0.2, 0.3]),
        3,
      ),
    );
    g.setAttribute(
      'normal',
      new Float32BufferAttribute(
        xs.flatMap(() => [0, 1, 0]),
        3,
      ),
    );
    drapeOverRoof(g, { startArc: -0.5 });
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    xs.forEach((x, i) => {
      const r = roofAt(-0.5 + x);
      expect(pos.getX(i)).toBeCloseTo(r.x + r.nx * 0.2, 5);
      expect(pos.getY(i)).toBeCloseTo(r.y + r.ny * 0.2, 5);
      expect(pos.getZ(i)).toBeCloseTo(0.3, 6);
      expect(nor.getX(i)).toBeCloseTo(r.nx, 5);
      expect(nor.getY(i)).toBeCloseTo(r.ny, 5);
    });
  });

  it('flattens a hump before laying it down', () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([0, 0.45, 0, 1, 0, 0], 3));
    drapeOverRoof(g, { startArc: 0, flatten: (x) => (x < 0.5 ? 0.45 : 0) });
    expect(g.getAttribute('position').getY(0)).toBeCloseTo(RIDGE, 2);
  });
});

describe('props built in code (T-056)', () => {
  it('lay the engine pipes on the shell, clear of the reindeer and the door zone', () => {
    const g = enginePipes();
    const pts = points(g);
    // Only the pipes' ends go into the wall or the snow.
    const inside = pts.filter((q) => insideBarrel(q, 0.12));
    expect(inside.length / pts.length).toBeLessThan(0.02);
    expect(pts.some((q) => inReindeer(q) && q.y > 0)).toBe(false);
    expect(pts.some(inDoorZone)).toBe(false);
    expect(Math.max(...pts.map((q) => q.y))).toBeLessThan(RIDGE + 0.9);
    // Where Mary walks (below her head), pipes and couplings stay within 0.25 m of the hangar's
    // collider: she stops 0.45 m off it, so she brushes them at most.
    const low = pts.filter((q) => q.y < 1.7);
    expect(Math.max(...low.map((q) => Math.abs(q.x)))).toBeLessThan(HANGAR.halfWidth + 0.25);
  });

  it('drapes the cloth over the roof without cutting into it', () => {
    const g = stealthCloth();
    const pts = points(g);
    expect(pts.filter((q) => insideBarrel(q, 0.01))).toEqual([]);
    expect(pts.some((q) => inReindeer(q))).toBe(false);
    expect(pts.some(inDoorZone)).toBe(false);
    // It hangs down the right side to the snow and spreads past the wall.
    expect(Math.max(...pts.map((q) => q.x))).toBeGreaterThan(HANGAR.halfWidth);
    expect(Math.min(...pts.map((q) => q.y))).toBeLessThan(0.1);
  });

  it('puts the "!" on the plaque front and the check on its back, in opposite tones', () => {
    const g = plaqueSign({ post: false });
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    const luma = (i: number) => 0.2126 * col.getX(i) + 0.7152 * col.getY(i) + 0.0722 * col.getZ(i);
    const red = new Color(PALETTE.red);
    const green = new Color(PALETTE.evergreen);
    const is = (i: number, c: Color) =>
      Math.hypot(col.getX(i) - c.r, col.getY(i) - c.g, col.getZ(i) - c.b) < 1e-5;
    let front = 0;
    let back = 0;
    for (let i = 0; i < pos.count; i++) {
      if (is(i, red)) {
        expect(pos.getZ(i)).toBeGreaterThan(0.1);
        front++;
      }
      if (is(i, green)) {
        expect(pos.getZ(i)).toBeLessThan(-0.1);
        back++;
      }
    }
    // Mean tone of each face, weighted by the area of the triangles facing out of it.
    const tone = { front: { sum: 0, area: 0 }, back: { sum: 0, area: 0 } };
    const idx = g.index;
    const corner = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    for (let t = 0; t < triangles(g); t++) {
      const [a, b, c] = [0, 1, 2].map((k) => corner(t, k)) as [number, number, number];
      const z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      // Signed area in xy: positive when the triangle faces +z.
      const area =
        ((pos.getX(b) - pos.getX(a)) * (pos.getY(c) - pos.getY(a)) -
          (pos.getX(c) - pos.getX(a)) * (pos.getY(b) - pos.getY(a))) /
        2;
      const side = z > 0.1 && area > 0 ? tone.front : z < -0.1 && area < 0 ? tone.back : null;
      if (!side) continue;
      side.sum += Math.abs(area) * ((luma(a) + luma(b) + luma(c)) / 3);
      side.area += Math.abs(area);
    }
    expect(front).toBeGreaterThan(0);
    expect(back).toBeGreaterThan(0);
    // Greyscale check (colour-blind): the unsolved face is light, the solved face dark.
    expect(tone.front.sum / tone.front.area - tone.back.sum / tone.back.area).toBeGreaterThan(0.3);
    expect(triangles(plaqueSign({ post: true }))).toBeGreaterThan(triangles(g));
  });

  it('stays small: triangles drawn per hangar, and again in the shadow pass', () => {
    const counts = {
      pipes: triangles(enginePipes()),
      cloth: triangles(stealthCloth()),
      hatch: triangles(filterHatch()),
      plaque: triangles(plaqueSign({ post: false })),
      propellerShadow: triangles(propellerShadow()),
      beaconShadow: triangles(beaconShadow()),
    };
    console.info('code props, triangles:', JSON.stringify(counts));
    expect(counts.pipes).toBeLessThan(5000);
    expect(counts.cloth).toBeLessThan(5000);
    expect(counts.plaque).toBeLessThan(600);
    // Shadow stand-ins replace models of over 4k triangles.
    expect(counts.propellerShadow).toBeLessThan(200);
    expect(counts.beaconShadow).toBeLessThan(200);
  });
});
