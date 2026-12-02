/**
 * Clean-up steps for static Meshy models (T-055, ADR 0011), run on the raw mesh before it is scaled
 * and centred, so every number in tools/assets/config.ts is in raw Meshy units. Each step selects
 * what it changes by region and checks what it found, so a regenerated model fails the build
 * instead of being cut in the wrong place.
 *
 * - `dropPieces`: removes loose pieces (connected components), such as thin leftover sheets.
 * - `trimPiece`: clips one piece at a height and drops what lies above (a pole that runs up through
 *   a screen panel).
 * - `cutHole`: cuts a window opening through a wall: every surface inside the box is removed with
 *   exact clipping at its sides, glazing bars stay, and four flat quads in the wall's colour line
 *   the opening, so the cut ends of the logs never show.
 * - `tintPieces` (T-056): recolours the texels under the selected pieces' UVs, keeping their shading
 *   (a globe stand from orange to tan, a dish's olive mound to grey).
 * - `splitPart` (T-056): moves the selected triangles, optionally clipped below a height, into their
 *   own primitive with a plain material of their own (a glowing lamp, a glass dome on a gold lip).
 *   Split steps come last: every other step works on one primitive.
 */
import type { Accessor, Document, Material, Transform, TypedArray } from '@gltf-transform/core';
import { Primitive } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { transformMesh } from '@gltf-transform/functions';
import { Matrix4, Vector3 } from 'three';
import {
  components,
  nearestSampler,
  pickTexel,
  straighten,
  type DecodedImage,
  type RegionBox,
  type Rgb,
} from './rig.ts';

/** Raw mesh arrays: one triangle list with positions, normals and UVs. */
export interface MeshArrays {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}

/**
 * Pieces whose bounding-box centre lies in `region`, (if set) no thicker than `maxThickness` on
 * their thinnest side, and (if set) whose bounding-box size on each axis lies in `span`.
 */
export interface PieceSelector {
  region: RegionBox;
  maxThickness?: number;
  span?: RegionBox;
}

/** A plain glTF material for a split part. Colours are sRGB hex, as in src/world/palette.ts. */
export interface PartMaterial {
  name: string;
  color: string;
  /** Below 1, the part is alpha-blended (glass). */
  opacity?: number;
  metallic?: number;
  roughness?: number;
  emissive?: string;
  /** KHR_materials_emissive_strength: emissive above 1, for a lamp that glows. */
  emissiveStrength?: number;
  /**
   * Keeps the model's base-colour texture under the colour, and its sidedness, so a white part
   * looks as it did; otherwise the part is untextured and single-sided.
   */
  keepTexture?: boolean;
}

export interface Hole {
  x: [number, number];
  y: [number, number];
  /** Only surfaces whose triangle centre lies in this depth range are cut (the front wall). */
  z: [number, number];
  /** Glazing bars that must stay: pieces lying across the opening, narrower than it in x. */
  bars: number;
}

export type CleanupStep =
  | { kind: 'dropPieces'; select: PieceSelector; triangles: number }
  | { kind: 'trimPiece'; select: PieceSelector; aboveY: number }
  | { kind: 'cutHole'; holes: Hole[] }
  | {
      kind: 'tintPieces';
      select: PieceSelector;
      /** Triangles under the selected pieces; anything else fails the build. */
      triangles: number;
      /** The pieces' average paint now (sRGB 0–255) and how far any channel may be off. */
      source: { rgb: Rgb; tolerance: number };
      /** sRGB hex the pieces' average paint becomes. */
      color: string;
    }
  | {
      kind: 'splitPart';
      /** Pieces to take; all that is left when omitted. */
      select?: PieceSelector;
      /** Takes only what lies below this height, clipping the triangles that cross it. */
      belowY?: number;
      material: PartMaterial;
      /** Triangles in the part after clipping; anything else fails the build. */
      triangles: number;
    };

export interface CleanupStats {
  /** One line per step, for the build log. */
  log: string[];
}

/** A split part: its triangles and its material. */
export interface CleanupPart {
  material: PartMaterial;
  mesh: MeshArrays;
}

const inRange = (v: number, r?: [number, number]) => !r || (v >= r[0] && v <= r[1]);

interface Piece {
  min: number[];
  max: number[];
  triangles: number;
}

function pieces(mesh: MeshArrays) {
  const { count, compOfVertex } = components(mesh.positions, mesh.indices);
  const list: Piece[] = Array.from({ length: count }, () => ({
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
    triangles: 0,
  }));
  const p = mesh.positions;
  for (let i = 0; i < p.length / 3; i++) {
    const c = list[compOfVertex[i]!]!;
    for (let k = 0; k < 3; k++) {
      c.min[k] = Math.min(c.min[k]!, p[i * 3 + k]!);
      c.max[k] = Math.max(c.max[k]!, p[i * 3 + k]!);
    }
  }
  for (let t = 0; t < mesh.indices.length; t += 3)
    list[compOfVertex[mesh.indices[t]!]!]!.triangles++;
  return { list, compOfVertex };
}

function selects(piece: Piece, s: PieceSelector): boolean {
  const c = [0, 1, 2].map((k) => (piece.min[k]! + piece.max[k]!) / 2);
  const r = s.region;
  if (!inRange(c[0]!, r.x) || !inRange(c[1]!, r.y) || !inRange(c[2]!, r.z)) return false;
  const size = [0, 1, 2].map((k) => piece.max[k]! - piece.min[k]!);
  if (s.span && (!inRange(size[0]!, s.span.x) || !inRange(size[1]!, s.span.y))) return false;
  if (s.span && !inRange(size[2]!, s.span.z)) return false;
  if (s.maxThickness === undefined) return true;
  return Math.min(...size) <= s.maxThickness;
}

/** A vertex with all its attributes, so clipping can interpolate them. */
interface V {
  p: [number, number, number];
  n: [number, number, number];
  uv: [number, number];
}

function vertex(mesh: MeshArrays, i: number): V {
  const { positions: P, normals: N, uvs: U } = mesh;
  return {
    p: [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!],
    n: [N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!],
    uv: [U[i * 2]!, U[i * 2 + 1]!],
  };
}

function mix(a: V, b: V, t: number): V {
  const l = (x: number, y: number) => x + (y - x) * t;
  const n: [number, number, number] = [l(a.n[0], b.n[0]), l(a.n[1], b.n[1]), l(a.n[2], b.n[2])];
  const len = Math.hypot(...n) || 1;
  return {
    p: [l(a.p[0], b.p[0]), l(a.p[1], b.p[1]), l(a.p[2], b.p[2])],
    n: [n[0] / len, n[1] / len, n[2] / len],
    uv: [l(a.uv[0], b.uv[0]), l(a.uv[1], b.uv[1])],
  };
}

/**
 * Sutherland–Hodgman against one axis-aligned plane: keeps the part of `poly` where
 * `sign * (p[axis] - value) >= 0`.
 */
export function clipPolygon(poly: V[], axis: 0 | 1 | 2, value: number, sign: 1 | -1): V[] {
  const out: V[] = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k]!;
    const b = poly[(k + 1) % poly.length]!;
    const da = sign * (a.p[axis] - value);
    const db = sign * (b.p[axis] - value);
    if (da >= 0) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push(mix(a, b, da / (da - db)));
  }
  return out;
}

/** Builds mesh arrays from polygons (fanned into triangles). Shared vertices are welded later. */
/**
 * Drops points on a straight run of a clipped polygon (rig.ts `straighten`): successive clips leave
 * several points on one cut line, which would fan into zero-area triangles.
 */
function simplePolygon(poly: V[]): V[] {
  if (poly.length <= 3) return poly;
  const at = new Map<Vector3, V>();
  const loop = poly.map((v) => {
    const p = new Vector3(...v.p);
    at.set(p, v);
    return p;
  });
  return straighten(loop).map((p) => at.get(p)!);
}

/**
 * Zero area up to float error: collinear or repeated points left by clipping, including points a
 * hair apart that the float32 output would merge (edges under a micrometre in raw units).
 */
function isSliver(poly: V[]): boolean {
  let longest = 0;
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k]!.p;
    const b = poly[(k + 1) % poly.length]!.p;
    longest = Math.max(longest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  return longest < 1e-6 || polygonArea(poly) <= 1e-6 * longest * longest;
}

function fromPolygons(polys: V[][]): MeshArrays {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  for (const raw of polys) {
    const poly = simplePolygon(raw);
    if (poly.length < 3 || isSliver(poly)) continue;
    const base = P.length / 3;
    for (const v of poly) {
      P.push(...v.p);
      N.push(...v.n);
      U.push(...v.uv);
    }
    for (let k = 1; k + 1 < poly.length; k++) {
      if (!isSliver([poly[0]!, poly[k]!, poly[k + 1]!])) I.push(base, base + k, base + k + 1);
    }
  }
  return {
    positions: Float32Array.from(P),
    normals: Float32Array.from(N),
    uvs: Float32Array.from(U),
    indices: Uint32Array.from(I),
  };
}

function triangles(mesh: MeshArrays, keep: (t: number) => boolean): V[][] {
  const out: V[][] = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    if (!keep(t)) continue;
    out.push([0, 1, 2].map((k) => vertex(mesh, mesh.indices[t + k]!)));
  }
  return out;
}

/** Removes the selected pieces. Throws unless they hold exactly `expected` triangles. */
export function dropPieces(mesh: MeshArrays, select: PieceSelector, expected: number) {
  const { list, compOfVertex } = pieces(mesh);
  const drop = list.map((p) => selects(p, select));
  const removed = list.reduce((s, p, c) => s + (drop[c] ? p.triangles : 0), 0);
  if (removed !== expected)
    throw new Error(`cleanup: dropPieces matched ${removed} triangles, expected ${expected}`);
  const out = fromPolygons(triangles(mesh, (t) => !drop[compOfVertex[mesh.indices[t]!]!]));
  return { mesh: out, log: `dropped ${drop.filter(Boolean).length} pieces, ${removed} triangles` };
}

/** Clips the one selected piece at height `aboveY` and drops what lies above it. */
export function trimPiece(mesh: MeshArrays, select: PieceSelector, aboveY: number) {
  const { list, compOfVertex } = pieces(mesh);
  const hits = list.flatMap((p, c) => (selects(p, select) ? [c] : []));
  if (hits.length !== 1) throw new Error(`cleanup: trimPiece matched ${hits.length} pieces, not 1`);
  const target = hits[0]!;
  const polys: V[][] = [];
  let before = 0;
  let after = 0;
  triangles(mesh, () => true).forEach((tri, k) => {
    if (compOfVertex[mesh.indices[k * 3]!] !== target) {
      polys.push(tri);
      return;
    }
    before++;
    const kept = clipPolygon(tri, 1, aboveY, -1);
    after += Math.max(0, kept.length - 2);
    polys.push(kept);
  });
  return {
    mesh: fromPolygons(polys),
    log: `trimmed a ${before}-triangle piece at y ${aboveY}: ${after} triangles left`,
  };
}

/**
 * Cuts each hole: surfaces inside it are removed and clipped exactly at its four sides; glazing
 * bars (pieces narrower than the hole in x, centred in it) stay. Each opening is lined with four
 * flat quads from the front to the back of what was cut, in the colour of the wall's inside face
 * (`sample` picks it from the texture; without one, the first removed triangle's UV).
 */
export function cutHoles(mesh: MeshArrays, holes: Hole[], sample?: (u: number, v: number) => Rgb) {
  const { list, compOfVertex } = pieces(mesh);
  const tris = triangles(mesh, () => true);
  const keepPiece = new Set<number>();
  const log: string[] = [];
  for (const h of holes) {
    const bars = list.flatMap((p, c) => {
      const cx = (p.min[0]! + p.max[0]!) / 2;
      const cy = (p.min[1]! + p.max[1]!) / 2;
      const across =
        p.min[0]! >= h.x[0] && p.max[0]! <= h.x[1] && inRange(cy, h.y) && inRange(cx, h.x);
      const inDepth = inRange((p.min[2]! + p.max[2]!) / 2, h.z);
      return across && inDepth ? [c] : [];
    });
    if (bars.length !== h.bars)
      throw new Error(
        `cleanup: hole at x ${h.x.join('..')} found ${bars.length} bars, expected ${h.bars}`,
      );
    for (const b of bars) keepPiece.add(b);
  }

  let polys = tris.map((poly, k) => ({ poly, piece: compOfVertex[mesh.indices[k * 3]!]! }));
  const lining: V[][] = [];
  holes.forEach((h, hi) => {
    const next: typeof polys = [];
    const removed: V[][] = [];
    polys.forEach(({ poly, piece }) => {
      const cz = poly.reduce((s, v) => s + v.p[2], 0) / poly.length;
      const xs = poly.map((v) => v.p[0]);
      const ys = poly.map((v) => v.p[1]);
      const overlaps =
        Math.max(...xs) > h.x[0] &&
        Math.min(...xs) < h.x[1] &&
        Math.max(...ys) > h.y[0] &&
        Math.min(...ys) < h.y[1];
      if (keepPiece.has(piece) || !inRange(cz, h.z) || !overlaps) {
        next.push({ poly, piece });
        return;
      }
      // Outside the opening: left, right, then below and above between its sides.
      const mid = clipPolygon(clipPolygon(poly, 0, h.x[0], 1), 0, h.x[1], -1);
      for (const part of [
        clipPolygon(poly, 0, h.x[0], -1),
        clipPolygon(poly, 0, h.x[1], 1),
        clipPolygon(mid, 1, h.y[0], -1),
        clipPolygon(mid, 1, h.y[1], 1),
      ])
        if (part.length >= 3) next.push({ poly: part, piece });
      removed.push(clipPolygon(clipPolygon(mid, 1, h.y[0], 1), 1, h.y[1], -1));
    });
    const cut = removed.filter((p) => p.length >= 3);
    if (cut.length === 0) throw new Error(`cleanup: hole ${hi} cut nothing`);
    const zs = cut.flatMap((p) => p.map((v) => v.p[2]));
    const front = Math.max(...zs);
    const back = Math.min(...zs);
    // The wall's inside face: removed surfaces facing into the building.
    const inside = cut.filter((p) => p.reduce((s, v) => s + v.n[2], 0) / p.length < -0.5);
    const from = inside.length > 0 ? inside : cut;
    const texel = pickTexel(
      from.map((p) => ({
        u: p.reduce((s, v) => s + v.uv[0], 0) / p.length,
        v: p.reduce((s, v) => s + v.uv[1], 0) / p.length,
        area: polygonArea(p),
      })),
      sample,
    );
    const uv: [number, number] = [texel.u, texel.v];
    const q = (p: [number, number, number][], n: [number, number, number]): V[] =>
      p.map((pp) => ({ p: pp, n, uv }));
    const [x0, x1] = h.x;
    const [y0, y1] = h.y;
    // Each side faces into the opening and winds counter-clockwise seen from there.
    lining.push(
      q(
        [
          [x0, y0, back],
          [x0, y1, back],
          [x0, y1, front],
          [x0, y0, front],
        ],
        [1, 0, 0],
      ),
      q(
        [
          [x1, y0, front],
          [x1, y1, front],
          [x1, y1, back],
          [x1, y0, back],
        ],
        [-1, 0, 0],
      ),
      q(
        [
          [x0, y0, front],
          [x1, y0, front],
          [x1, y0, back],
          [x0, y0, back],
        ],
        [0, 1, 0],
      ),
      q(
        [
          [x0, y1, back],
          [x1, y1, back],
          [x1, y1, front],
          [x0, y1, front],
        ],
        [0, -1, 0],
      ),
    );
    log.push(
      `hole x ${x0}..${x1} y ${y0}..${y1}: removed ${cut.length} polygons, depth ${back.toFixed(3)}..${front.toFixed(3)}, ${h.bars} bars kept`,
    );
    polys = next;
  });
  return { mesh: fromPolygons([...polys.map((p) => p.poly), ...lining]), log: log.join('; ') };
}

function polygonArea(poly: V[]): number {
  let a = 0;
  for (let k = 1; k + 1 < poly.length; k++) {
    const [p0, p1, p2] = [poly[0]!.p, poly[k]!.p, poly[k + 1]!.p];
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    a +=
      Math.hypot(
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ) / 2;
  }
  return a;
}

/** sRGB hex (#rrggbb) to 0–255 channels. */
export function hexRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * Marks the texels whose centres lie inside a triangle given in UVs (glTF: v down the image), and
 * returns how many there are (0 for a triangle too thin to hold a texel centre).
 */
export function rasterUv(mask: Uint8Array, w: number, h: number, uv: [number, number][]): number {
  const [a, b, c] = uv.map(([u, v]) => [u * w, v * h] as [number, number]) as [
    [number, number],
    [number, number],
    [number, number],
  ];
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(area) < 1e-12) return 0;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  let marked = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
      if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) {
        mask[y * w + x] = 1;
        marked++;
      }
    }
  }
  return marked;
}

/** How far (sRGB 0–255, any channel) a tint's resulting average paint may be from its colour. */
export const TINT_MATCH = 4;

/**
 * Recolours the selected pieces' paint in `image` (in place): each texel under their UVs, plus a
 * margin of `ceil(width / 512)` texels so the seams stay tinted once the texture is downsized,
 * becomes `color` scaled by its brightness relative to the pieces' average, so the clay's shading
 * stays. The margin never reaches texels under any other piece. Throws unless the pieces hold
 * exactly `expected` triangles and their average paint is within `source.tolerance` of `source.rgb`
 * on every channel, and unless the tinted paint then averages within TINT_MATCH of `color`.
 */
export function tintPieces(
  mesh: MeshArrays,
  select: PieceSelector,
  expected: number,
  image: DecodedImage,
  source: { rgb: Rgb; tolerance: number },
  color: string,
) {
  const { list, compOfVertex } = pieces(mesh);
  const chosen = list.map((p) => selects(p, select));
  const triangles = list.reduce((s, p, c) => s + (chosen[c] ? p.triangles : 0), 0);
  if (triangles !== expected)
    throw new Error(`cleanup: tintPieces matched ${triangles} triangles, expected ${expected}`);
  const { width: w, height: h, data } = image;
  const mine = new Uint8Array(w * h);
  const other = new Uint8Array(w * h);
  const U = mesh.uvs;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const uv = [0, 1, 2].map((k) => {
      const i = mesh.indices[t + k]!;
      return [U[i * 2]!, U[i * 2 + 1]!] as [number, number];
    });
    rasterUv(chosen[compOfVertex[mesh.indices[t]!]!] ? mine : other, w, h, uv);
  }
  const isPaint = (o: number) => data[o]! + data[o + 1]! + data[o + 2]! >= GAP_LEVEL;
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mine[i] || !isPaint(i * 4)) continue;
    for (let k = 0; k < 3; k++) sum[k]! += data[i * 4 + k]!;
    n++;
  }
  if (n === 0) throw new Error('cleanup: tintPieces found no paint under the pieces');
  const avg = sum.map((v) => v / n) as Rgb;
  if (avg.some((v, k) => Math.abs(v - source.rgb[k]!) > source.tolerance))
    throw new Error(
      `cleanup: tintPieces found paint ${avg.map((v) => v.toFixed(0)).join(',')}, expected ${source.rgb.join(',')} ± ${source.tolerance}`,
    );
  // The margin: texels near the pieces' islands and at least `r` from any other piece's, so a
  // downsized texture does not blend the new colour into a neighbouring island's edge.
  const r = Math.ceil(w / 512);
  const near = (src: Uint8Array) => {
    const out = new Uint8Array(src);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!src[y * w + x]) continue;
        for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++)
          for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++)
            out[yy * w + xx] = 1;
      }
    }
    return out;
  };
  const nearOther = near(other);
  const paint = near(mine).map((v, i) => (mine[i] || (v && !nearOther[i]) ? 1 : 0));
  const target = hexRgb(color);
  const mean = luma(avg[0], avg[1], avg[2]);
  // Each texel's shading: its brightness against the pieces' average. Atlas gaps in the margin take
  // the plain colour, so a downsized seam blends towards it.
  const shade = (o: number) => (isPaint(o) ? luma(data[o]!, data[o + 1]!, data[o + 2]!) / mean : 1);
  // A light colour (cream) clips its highlights at 255, which pulls the average below the colour:
  // a gain per channel, found by a few fixed-point steps, lifts the rest to make up for it.
  const value = (c: number, k: number, g: number) =>
    Math.max(0, Math.min(255, Math.round(target[c]! * k * g)));
  const gain = [1, 1, 1];
  for (let c = 0; c < 3; c++) {
    for (let step = 0; step < 8; step++) {
      let s = 0;
      let n = 0;
      for (let i = 0; i < w * h; i++) {
        if (!mine[i] || !isPaint(i * 4)) continue;
        s += value(c, shade(i * 4), gain[c]!);
        n++;
      }
      if (s === 0 || Math.abs(s / n - target[c]!) < 0.5) break;
      gain[c]! *= target[c]! / (s / n);
    }
  }
  let tinted = 0;
  for (let i = 0; i < w * h; i++) {
    if (!paint[i]) continue;
    const o = i * 4;
    const k = shade(o);
    for (let c = 0; c < 3; c++) data[o + c] = value(c, k, gain[c]!);
    tinted++;
  }
  // The match: the pieces' paint now averages to the colour asked for (clamped highlights would
  // pull it off), so the shipped texture holds the palette token, not just a nudge towards it.
  const after = [0, 0, 0];
  let m = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mine[i] || !isPaint(i * 4)) continue;
    for (let k = 0; k < 3; k++) after[k]! += data[i * 4 + k]!;
    m++;
  }
  const result = after.map((v) => v / m) as Rgb;
  if (result.some((v, k) => Math.abs(v - target[k]!) > TINT_MATCH))
    throw new Error(
      `cleanup: tintPieces left paint ${result.map((v) => v.toFixed(0)).join(',')}, not ${color} ± ${TINT_MATCH}`,
    );
  const pieceCount = chosen.filter(Boolean).length;
  return {
    log: `tinted ${pieceCount} pieces, ${triangles} triangles: paint ${avg.map((v) => v.toFixed(0)).join(',')} → ${result.map((v) => v.toFixed(0)).join(',')} (${color}), ${tinted} texels (margin ${r})`,
  };
}

/**
 * Splits off the selected triangles (every triangle when `select` is omitted). With `belowY`, only
 * what lies below that height goes, and triangles that cross it are clipped exactly. Throws unless
 * the part holds exactly `expected` triangles.
 */
export function splitPart(
  mesh: MeshArrays,
  select: PieceSelector | undefined,
  belowY: number | undefined,
  expected: number,
) {
  const { list, compOfVertex } = pieces(mesh);
  const keep: V[][] = [];
  const part: V[][] = [];
  triangles(mesh, () => true).forEach((tri, k) => {
    const chosen = !select || selects(list[compOfVertex[mesh.indices[k * 3]!]!]!, select);
    if (!chosen) keep.push(tri);
    else if (belowY === undefined) part.push(tri);
    else {
      const ys = tri.map((v) => v.p[1]);
      if (Math.max(...ys) <= belowY) part.push(tri);
      else if (Math.min(...ys) >= belowY) keep.push(tri);
      else {
        part.push(clipPolygon(tri, 1, belowY, -1));
        keep.push(clipPolygon(tri, 1, belowY, 1));
      }
    }
  });
  const out = { mesh: fromPolygons(keep), part: fromPolygons(part) };
  const count = out.part.indices.length / 3;
  if (count !== expected)
    throw new Error(`cleanup: splitPart got ${count} triangles, expected ${expected}`);
  return { ...out, log: `split off ${count} triangles` };
}

/**
 * Runs the steps in order. Pure apart from `image`, which tint steps recolour in place; cut holes
 * take their lining colour from it.
 */
export function runCleanup(
  mesh: MeshArrays,
  steps: readonly CleanupStep[],
  image?: DecodedImage,
): { mesh: MeshArrays; parts: CleanupPart[]; imageChanged: boolean; stats: CleanupStats } {
  const log: string[] = [];
  const parts: CleanupPart[] = [];
  let imageChanged = false;
  let m = mesh;
  const sample = image ? nearestSampler(image) : undefined;
  for (const step of steps) {
    if (parts.length > 0 && step.kind !== 'splitPart')
      throw new Error(`cleanup: ${step.kind} after splitPart; split steps come last`);
    let line: string;
    if (step.kind === 'splitPart') {
      const r = splitPart(m, step.select, step.belowY, step.triangles);
      parts.push({ material: step.material, mesh: r.part });
      m = r.mesh;
      line = `${r.log} as ${step.material.name}, ${m.indices.length / 3} left`;
    } else if (step.kind === 'tintPieces') {
      if (!image) throw new Error('cleanup: tintPieces needs the base-colour image');
      line = tintPieces(m, step.select, step.triangles, image, step.source, step.color).log;
      imageChanged = true;
    } else {
      const r =
        step.kind === 'dropPieces'
          ? dropPieces(m, step.select, step.triangles)
          : step.kind === 'trimPiece'
            ? trimPiece(m, step.select, step.aboveY)
            : cutHoles(m, step.holes, sample);
      m = r.mesh;
      line = r.log;
    }
    log.push(`${step.kind}: ${line}`);
  }
  return { mesh: m, parts, imageChanged, stats: { log } };
}

/** sRGB 0–255 to the linear 0–1 that glTF colour factors hold. */
function linear(rgb: Rgb): [number, number, number] {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])];
}

function createPartMaterial(doc: Document, spec: PartMaterial, base: Material | null): Material {
  const m = doc
    .createMaterial(spec.name)
    .setBaseColorFactor([...linear(hexRgb(spec.color)), spec.opacity ?? 1])
    .setMetallicFactor(spec.metallic ?? 0)
    .setRoughnessFactor(spec.roughness ?? 1);
  if ((spec.opacity ?? 1) < 1) m.setAlphaMode('BLEND');
  if (spec.keepTexture) {
    m.setBaseColorTexture(base?.getBaseColorTexture() ?? null);
    m.setDoubleSided(base?.getDoubleSided() ?? false);
  }
  if (spec.emissive) {
    m.setEmissiveFactor(linear(hexRgb(spec.emissive)));
    if (spec.emissiveStrength !== undefined) {
      const ext = doc.createExtension(KHRMaterialsEmissiveStrength);
      m.setExtension(
        'KHR_materials_emissive_strength',
        ext.createEmissiveStrength().setEmissiveStrength(spec.emissiveStrength),
      );
    }
  }
  return m;
}

/** The one unskinned triangle primitive of a static Meshy model, or an error. */
function soleTriangles(doc: Document): Primitive {
  const nodes = doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getMesh());
  if (nodes.length !== 1 || nodes[0]!.getSkin())
    throw new Error(`cleanup: expected one unskinned mesh, found ${nodes.length}`);
  if (!new Matrix4().fromArray(nodes[0]!.getWorldMatrix()).equals(new Matrix4()))
    throw new Error('cleanup: the mesh node must have no transform');
  const prims = nodes[0]!.getMesh()!.listPrimitives();
  if (prims.length !== 1 || prims[0]!.getMode() !== Primitive.Mode.TRIANGLES)
    throw new Error('cleanup: expected one triangle primitive');
  return prims[0]!;
}

/**
 * gltf-transform step: runs the clean-up steps on a static model's one primitive. Run first, on
 * the raw model (raw Meshy units), before scaling, centring and weld().
 */
export function cleanupMesh(options: {
  steps: readonly CleanupStep[];
  decodeImage?: (bytes: Uint8Array) => Promise<DecodedImage>;
  /** PNG encoder for a texture that tint steps changed. */
  encodeImage?: (image: DecodedImage) => Promise<Uint8Array>;
  onStats?: (stats: CleanupStats) => void;
}): Transform {
  const fn: Transform = async (doc: Document) => {
    const prim = soleTriangles(doc);
    const floats = (semantic: string): Float32Array<ArrayBuffer> => {
      const acc = prim.getAttribute(semantic);
      if (!acc) throw new Error(`cleanup: primitive has no ${semantic}`);
      const size = acc.getElementSize();
      const out = new Float32Array(acc.getCount() * size);
      const el: number[] = [];
      for (let i = 0; i < acc.getCount(); i++) out.set(acc.getElement(i, el), i * size);
      return out;
    };
    const positions = floats('POSITION');
    const indices = prim.getIndices()?.getArray();
    const material = prim.getMaterial();
    const texture = material?.getBaseColorTexture() ?? null;
    const bytes = texture?.getImage();
    const image = bytes && options.decodeImage ? await options.decodeImage(bytes) : undefined;
    const { mesh, parts, imageChanged, stats } = runCleanup(
      {
        positions,
        normals: floats('NORMAL'),
        uvs: floats('TEXCOORD_0'),
        indices: indices
          ? Uint32Array.from(indices)
          : Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
      },
      options.steps,
      image,
    );
    if (imageChanged && texture && image) {
      if (!options.encodeImage) throw new Error('cleanup: a tint step needs encodeImage');
      texture.setImage(await options.encodeImage(image)).setMimeType('image/png');
    }
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    const make = (type: ReturnType<Accessor['getType']>, array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const fill = (target: Primitive, arrays: MeshArrays) => {
      for (const semantic of target.listSemantics()) target.setAttribute(semantic, null);
      target
        .setAttribute('POSITION', make('VEC3', arrays.positions))
        .setAttribute('NORMAL', make('VEC3', arrays.normals))
        .setAttribute('TEXCOORD_0', make('VEC2', arrays.uvs))
        .setIndices(make('SCALAR', arrays.indices));
    };
    const gltfMesh = doc
      .getRoot()
      .listMeshes()
      .find((m) => m.listPrimitives().includes(prim));
    for (const part of parts) {
      const extra = doc
        .createPrimitive()
        .setMaterial(createPartMaterial(doc, part.material, material));
      fill(extra, part.mesh);
      gltfMesh?.addPrimitive(extra);
    }
    if (mesh.indices.length > 0) fill(prim, mesh);
    else {
      // Every triangle went to a part: the textured original is gone (prune() drops its texture).
      gltfMesh?.removePrimitive(prim);
      prim.dispose();
    }
    options.onStats?.(stats);
  };
  Object.defineProperty(fn, 'name', { value: 'cleanupMesh' });
  return fn;
}

/** Raw units to metres: one factor, or one per axis (x, y, z) to fit a collider (T-056). */
export type StaticScale = number | readonly [number, number, number];

/**
 * gltf-transform step: bakes a scale (raw units to metres) and a turn about +y (degrees, so every
 * model faces +z) into the mesh. Run before center().
 */
export function placeStatic(options: { scale?: StaticScale; turnY?: number }): Transform {
  const fn: Transform = (doc: Document) => {
    const s = options.scale ?? 1;
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    const m = new Matrix4()
      .makeRotationY(((options.turnY ?? 0) * Math.PI) / 180)
      .multiply(new Matrix4().makeScale(sx, sy, sz));
    const elements = m.toArray() as Parameters<typeof transformMesh>[1];
    for (const mesh of doc.getRoot().listMeshes()) transformMesh(mesh, elements);
  };
  Object.defineProperty(fn, 'name', { value: 'placeStatic' });
  return fn;
}

/**
 * Average colour of the (2r + 1)² texels around a UV, skipping the black atlas gaps between UV
 * islands (a vertex usually sits on its island's edge). Black only if every texel is.
 */
/** R + G + B below this is the atlas background, not paint. */
export const GAP_LEVEL = 24;

export function sampleArea(img: DecodedImage, u: number, v: number, r: number): Rgb {
  const cx = Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width)));
  const cy = Math.min(img.height - 1, Math.max(0, Math.floor(v * img.height)));
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = Math.max(0, cy - r); y <= Math.min(img.height - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(img.width - 1, cx + r); x++) {
      const o = (y * img.width + x) * 4;
      if (img.data[o]! + img.data[o + 1]! + img.data[o + 2]! < GAP_LEVEL) continue;
      for (let k = 0; k < 3; k++) sum[k]! += img.data[o + k]!;
      n++;
    }
  }
  return n === 0 ? [0, 0, 0] : [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}

/**
 * gltf-transform step for a far LOD: bakes the base-colour texture into vertex colours (COLOR_0,
 * linear) and drops the texture and UVs. Meshy's UV atlas is cut into many islands, so a simplified
 * triangle often spans two of them and samples the black gaps between; vertex colours keep each
 * vertex's own colour instead.
 */
export function bakeVertexColors(options: {
  decodeImage: (bytes: Uint8Array) => Promise<DecodedImage>;
}): Transform {
  const fn: Transform = async (doc: Document) => {
    const prim = soleTriangles(doc);
    const material = prim.getMaterial();
    const texture = material?.getBaseColorTexture();
    const image = texture?.getImage();
    if (!material || !texture || !image) throw new Error('cleanup: no base-colour texture to bake');
    const img = await options.decodeImage(image);
    const uv = prim.getAttribute('TEXCOORD_0');
    if (!uv) throw new Error('cleanup: primitive has no TEXCOORD_0');
    const toLinear = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const colors = new Float32Array(uv.getCount() * 3);
    const el: number[] = [];
    // About 1/500 of the image: smooths stray texels without reaching across a whole island.
    const r = Math.max(1, Math.round(img.width / 500));
    for (let i = 0; i < uv.getCount(); i++) {
      uv.getElement(i, el);
      const c = sampleArea(img, el[0]!, el[1]!, r);
      for (let k = 0; k < 3; k++) colors[i * 3 + k] = toLinear(c[k]!);
    }
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    prim.setAttribute(
      'COLOR_0',
      doc.createAccessor().setType('VEC3').setArray(colors).setBuffer(buffer),
    );
    prim.setAttribute('TEXCOORD_0', null);
    material.setBaseColorTexture(null);
  };
  Object.defineProperty(fn, 'name', { value: 'bakeVertexColors' });
  return fn;
}
