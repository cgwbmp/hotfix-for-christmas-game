import { Document, type TypedArray } from '@gltf-transform/core';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../src/world/palette';
import { CABIN_MODEL, SNOWALL_POLE_MODEL } from '../../src/world/setPieces';
import {
  bakeVertexColors,
  cleanupMesh,
  clipPolygon,
  cutHoles,
  dropPieces,
  placeStatic,
  runCleanup,
  sampleArea,
  splitPart,
  TINT_MATCH,
  tintPieces,
  trimPiece,
  type MeshArrays,
} from './cleanup';
import { ASSETS } from './config';

type BoxSpec = [number, number, number, number, number, number];

/** Closed axis-aligned boxes as separate pieces, flat-shaded, each with its own UV. */
function boxes(specs: BoxSpec[], uvs: [number, number][] = []): MeshArrays {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  specs.forEach(([x0, y0, z0, x1, y1, z1], b) => {
    const c = (i: number) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
    // Corner indices per face, counter-clockwise seen from outside, with the face normal.
    const faces: [number[], number[]][] = [
      [
        [0, 4, 6, 2],
        [-1, 0, 0],
      ],
      [
        [1, 3, 7, 5],
        [1, 0, 0],
      ],
      [
        [0, 1, 5, 4],
        [0, -1, 0],
      ],
      [
        [2, 6, 7, 3],
        [0, 1, 0],
      ],
      [
        [0, 2, 3, 1],
        [0, 0, -1],
      ],
      [
        [4, 5, 7, 6],
        [0, 0, 1],
      ],
    ];
    for (const [quad, n] of faces) {
      const base = P.length / 3;
      for (const i of quad) {
        P.push(...c(i));
        N.push(...n);
        U.push(...(uvs[b] ?? [0.5, 0.5]));
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  });
  return {
    positions: Float32Array.from(P),
    normals: Float32Array.from(N),
    uvs: Float32Array.from(U),
    indices: Uint32Array.from(I),
  };
}

const tris = (m: MeshArrays) => m.indices.length / 3;

function corners(m: MeshArrays, t: number) {
  return [0, 1, 2].map((k) => {
    const i = m.indices[t * 3 + k]!;
    return new Vector3(m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]);
  });
}

function area(m: MeshArrays, keep: (centre: Vector3, normal: Vector3) => boolean = () => true) {
  let a = 0;
  for (let t = 0; t < tris(m); t++) {
    const [p0, p1, p2] = corners(m, t) as [Vector3, Vector3, Vector3];
    const cross = p1.clone().sub(p0).cross(p2.clone().sub(p0));
    const centre = p0.clone().add(p1).add(p2).divideScalar(3);
    if (keep(centre, cross.clone().normalize())) a += cross.length() / 2;
  }
  return a;
}

describe('cleanup: drop pieces', () => {
  // A thick box and two thin sheets.
  const mesh = boxes([
    [0, 0, 0, 1, 1, 1],
    [0.1, 0.1, 1.2, 0.9, 0.9, 1.21],
    [2, 0, 0, 2.005, 1, 1],
  ]);

  it('drops pieces no thicker than the limit and keeps the rest', () => {
    const out = dropPieces(mesh, { region: {}, maxThickness: 0.015 }, 24);
    expect(tris(out.mesh)).toBe(12);
    expect(Math.max(...out.mesh.positions)).toBe(1);
  });

  it('only inside its region', () => {
    const out = dropPieces(mesh, { region: { x: [1.5, 3] }, maxThickness: 0.015 }, 12);
    expect(tris(out.mesh)).toBe(24);
  });

  it('fails the build when the count is not the expected one', () => {
    expect(() => dropPieces(mesh, { region: {}, maxThickness: 0.015 }, 73)).toThrow(
      /matched 24 triangles, expected 73/,
    );
  });
});

describe('cleanup: select pieces by size (T-056)', () => {
  // Two crossed bars, as the gift-list scroll's two arms: one long in x, one long in z.
  const mesh = boxes([
    [-1, 0, -0.1, 1, 0.1, 0.1],
    [-0.1, 0.12, -1, 0.1, 0.2, 1],
  ]);

  it('drops the piece whose size on an axis is in range, though both share a centre', () => {
    const out = dropPieces(mesh, { region: {}, span: { x: [0, 0.5] } }, 12);
    expect(tris(out.mesh)).toBe(12);
    expect(Math.max(...out.mesh.positions.filter((_, i) => i % 3 === 0))).toBe(1);
  });
});

/** Flat quads as separate pieces, each covering its own UV rectangle [u0, v0, u1, v1]. */
function quads(specs: { x: number; uv: [number, number, number, number] }[]): MeshArrays {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  for (const { x, uv } of specs) {
    const base = P.length / 3;
    const [u0, v0, u1, v1] = uv;
    P.push(x, 0, 0, x + 1, 0, 0, x + 1, 1, 0, x, 1, 0);
    N.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    U.push(u0, v1, u1, v1, u1, v0, u0, v0);
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return {
    positions: Float32Array.from(P),
    normals: Float32Array.from(N),
    uvs: Float32Array.from(U),
    indices: Uint32Array.from(I),
  };
}

describe('cleanup: tint pieces (T-056)', () => {
  // 64 × 8 image: the left half orange paint with some shading, the right half blue.
  const W = 64;
  const H = 8;
  const image = () => {
    const data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        const shade = x % 2 ? 1.05 : 0.95;
        data.set(x < W / 2 ? [240 * shade, 144 * shade, 90 * shade, 255] : [60, 120, 220, 255], o);
      }
    return { data, width: W, height: H };
  };
  const mesh = quads([
    { x: 0, uv: [0, 0, 0.5, 1] },
    { x: 5, uv: [0.5, 0, 1, 1] },
  ]);
  const select = { region: { x: [0, 1] as [number, number] } };
  const source = { rgb: [240, 144, 90] as [number, number, number], tolerance: 10 };

  it("recolours the piece's paint, keeping its shading, and leaves other pieces alone", () => {
    const img = image();
    tintPieces(mesh, select, 2, img, source, '#a5703f');
    const at = (x: number) => Array.from(img.data.slice(x * 4, x * 4 + 3));
    // Darker and lighter texels keep their ratio round the new colour (165, 112, 63).
    expect(at(2)[0]).toBeLessThan(165);
    expect(at(3)[0]).toBeGreaterThan(165);
    expect((at(2)[0]! + at(3)[0]!) / 2).toBeCloseTo(165, -1);
    expect(at(40)).toEqual([60, 120, 220]);
    // The margin stops short of the other piece's island.
    expect(at(W / 2)).toEqual([60, 120, 220]);
  });

  it('lands the paint on the colour asked for, even a light one whose highlights clip (T-057)', () => {
    // Darker paint with strong shading (±30 %): cream's lighter texels would pass 255 (241 × 1.3).
    const img = image();
    for (let i = 0; i < W * H; i++)
      if (i % W < W / 2)
        img.data.set(
          [150, 90, 56].map((c) => c * (i % 2 ? 1.3 : 0.7)),
          i * 4,
        );
    const dark = { rgb: [150, 90, 56] as [number, number, number], tolerance: 10 };
    const { log } = tintPieces(mesh, select, 2, img, dark, '#f1e3c4');
    // Without the gain the clipped highlights would leave the red channel near 236.
    expect(Math.max(...Array.from({ length: W / 2 }, (_, x) => img.data[x * 4]!))).toBe(255);
    const sum = [0, 0, 0];
    let n = 0;
    for (let x = 0; x < W / 2; x++)
      for (let y = 0; y < H; y++) {
        for (let k = 0; k < 3; k++) sum[k]! += img.data[(y * W + x) * 4 + k]!;
        n++;
      }
    sum.forEach((v, k) =>
      expect(Math.abs(v / n - [241, 227, 196][k]!)).toBeLessThanOrEqual(TINT_MATCH),
    );
    expect(log).toMatch(/→ 24\d,22\d,19\d \(#f1e3c4\)/);
  });

  it('fails the build on the wrong triangles or paint', () => {
    expect(() => tintPieces(mesh, select, 4, image(), source, '#a5703f')).toThrow(
      /matched 2 triangles, expected 4/,
    );
    expect(() =>
      tintPieces(mesh, select, 2, image(), { rgb: [140, 127, 76], tolerance: 20 }, '#a5703f'),
    ).toThrow(/found paint 240,144,90, expected 140,127,76/);
  });
});

describe('cleanup: split a part off (T-056)', () => {
  const mesh = boxes([
    [0, 0, 0, 1, 1, 1],
    [2, 0, 0, 3, 1, 1],
  ]);

  it('takes whole pieces into the part', () => {
    const out = splitPart(mesh, { region: { x: [1.5, 3] } }, undefined, 12);
    expect(tris(out.part)).toBe(12);
    expect(tris(out.mesh)).toBe(12);
    expect(Math.min(...out.part.positions.filter((_, i) => i % 3 === 0))).toBe(2);
  });

  it('clips at a height: what lies below goes, exactly at the cut', () => {
    // Each box: its bottom (2) whole, each side's two triangles clipped to a triangle and a quad (3).
    const out = splitPart(mesh, undefined, 0.25, 28);
    const ys = (m: MeshArrays) => Array.from(m.positions).filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys(out.part))).toBeCloseTo(0.25, 6);
    expect(Math.min(...ys(out.mesh))).toBeCloseTo(0.25, 6);
    // Side walls are cut through; the bottoms go whole, the tops stay.
    expect(area(out.part) + area(out.mesh)).toBeCloseTo(area(mesh), 6);
  });

  it('fails the build on the wrong triangle count, and when another step follows it', () => {
    expect(() => splitPart(mesh, undefined, undefined, 5)).toThrow(/got 24 triangles, expected 5/);
    const material = { name: 'gold', color: '#d4a634' };
    expect(() =>
      runCleanup(mesh, [
        { kind: 'splitPart', select: { region: { x: [1.5, 3] } }, material, triangles: 12 },
        { kind: 'dropPieces', select: { region: {} }, triangles: 12 },
      ]),
    ).toThrow(/split steps come last/);
  });

  it('ships each part as its own primitive with its own material, and drops an emptied original', async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (type: 'VEC2' | 'VEC3' | 'SCALAR', array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', mesh.positions))
      .setAttribute('NORMAL', acc('VEC3', mesh.normals))
      .setAttribute('TEXCOORD_0', acc('VEC2', mesh.uvs))
      .setIndices(acc('SCALAR', mesh.indices))
      .setMaterial(doc.createMaterial('textured'));
    const gltfMesh = doc.createMesh().addPrimitive(prim);
    doc.createScene().addChild(doc.createNode().setMesh(gltfMesh));
    await doc.transform(
      cleanupMesh({
        steps: [
          {
            kind: 'splitPart',
            select: { region: { x: [1.5, 3] } },
            material: { name: 'lamp', color: '#ff5a4a', emissive: '#ff2a1a', emissiveStrength: 2 },
            triangles: 12,
          },
          {
            kind: 'splitPart',
            material: { name: 'glass', color: '#eef6fb', opacity: 0.4 },
            triangles: 12,
          },
        ],
      }),
    );
    const prims = gltfMesh.listPrimitives();
    expect(prims.map((p) => p.getMaterial()?.getName())).toEqual(['lamp', 'glass']);
    expect(prims[1]!.getMaterial()!.getAlphaMode()).toBe('BLEND');
    expect(prims[0]!.getMaterial()!.getExtension('KHR_materials_emissive_strength')).not.toBeNull();
  });

  it("a part that keeps the texture keeps the model's sidedness too (2026-11-29)", async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (type: 'VEC2' | 'VEC3' | 'SCALAR', array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const texture = doc.createTexture('paint');
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', mesh.positions))
      .setAttribute('NORMAL', acc('VEC3', mesh.normals))
      .setAttribute('TEXCOORD_0', acc('VEC2', mesh.uvs))
      .setIndices(acc('SCALAR', mesh.indices))
      .setMaterial(
        doc.createMaterial('textured').setBaseColorTexture(texture).setDoubleSided(true),
      );
    const gltfMesh = doc.createMesh().addPrimitive(prim);
    doc.createScene().addChild(doc.createNode().setMesh(gltfMesh));
    await doc.transform(
      cleanupMesh({
        steps: [
          {
            kind: 'splitPart',
            select: { region: { x: [1.5, 3] } },
            material: { name: 'camera', color: '#ffffff', keepTexture: true },
            triangles: 12,
          },
        ],
      }),
    );
    const part = gltfMesh.listPrimitives()[1]!.getMaterial()!;
    expect(part.getBaseColorTexture()).toBe(texture);
    expect(part.getDoubleSided()).toBe(true);
  });
});

describe('cleanup: trim a piece', () => {
  // A pole running up through a panel.
  const mesh = boxes([
    [-0.05, -1, -0.05, 0.05, 0.6, 0.05],
    [-1, 0, -0.2, 1, 1, 0.2],
  ]);

  it('clips the pole exactly at the height and drops what lies above', () => {
    const out = trimPiece(mesh, { region: { x: [-0.1, 0.1], y: [-1, 0] } }, 0.02);
    const ys: number[] = [];
    for (let t = 0; t < tris(out.mesh); t++) {
      const cs = corners(out.mesh, t);
      // Pole triangles are the thin ones; none reaches above the cut.
      if (cs.every((c) => Math.abs(c.x) <= 0.05 + 1e-6 && Math.abs(c.z) <= 0.05 + 1e-6))
        ys.push(...cs.map((c) => c.y));
    }
    expect(Math.max(...ys)).toBeCloseTo(0.02, 6);
    expect(Math.min(...ys)).toBe(-1);
    // The panel is untouched.
    expect(out.mesh.positions.filter((v) => v === 1).length).toBeGreaterThan(0);
  });

  it('fails the build unless exactly one piece matches', () => {
    expect(() => trimPiece(mesh, { region: {} }, 0.02)).toThrow(/matched 2 pieces/);
    expect(() => trimPiece(mesh, { region: { x: [5, 6] } }, 0.02)).toThrow(/matched 0 pieces/);
  });
});

describe('cleanup: cut a window hole', () => {
  // A wall slab (z 0..0.1, its outside face at +z), a window slab on it, a glazing bar across the
  // opening, and the back wall (z −3), which the hole must not touch.
  const wall: BoxSpec = [-2, 0, 0, 2, 3, 0.1];
  const windowSlab: BoxSpec = [-0.6, 0.9, 0.1, 0.6, 2.1, 0.12];
  const bar: BoxSpec = [-0.03, 0.95, 0.105, 0.03, 2.05, 0.115];
  const back: BoxSpec = [-2, 0, -3, 2, 3, -2.9];
  const mesh = boxes(
    [wall, windowSlab, bar, back],
    [
      [0.1, 0.1],
      [0.2, 0.2],
      [0.3, 0.3],
      [0.4, 0.4],
    ],
  );
  const hole = {
    x: [-0.5, 0.5] as [number, number],
    y: [1, 2] as [number, number],
    z: [-0.5, 0.5] as [number, number],
    bars: 1,
  };
  const out = cutHoles(mesh, [hole]);
  const inOpening = (c: Vector3) => c.x > -0.5 && c.x < 0.5 && c.y > 1 && c.y < 2;

  it('removes every surface inside the opening, exactly at its sides, except the bar', () => {
    const facing = (c: Vector3, n: Vector3) => inOpening(c) && Math.abs(n.z) > 0.9 && c.z > -1;
    // Only the bar's front and back faces are left facing ±z inside the opening.
    expect(area(out.mesh, facing)).toBeCloseTo(2 * 0.06 * 1.1, 6);
    // Outside the opening, the wall's front face keeps its area: 4 × 3 minus the 1 × 1 hole.
    const front = (c: Vector3, n: Vector3) => n.z > 0.9 && Math.abs(c.z - 0.1) < 1e-6;
    expect(area(out.mesh, front)).toBeCloseTo(4 * 3 - 1, 6);
  });

  it('leaves the back wall whole', () => {
    const backFaces = (c: Vector3) => c.z < -2;
    expect(area(out.mesh, backFaces)).toBeCloseTo(area(mesh, backFaces), 6);
  });

  it('lines the opening with four quads from the back of the wall to the window face, facing in', () => {
    const lining: { centre: Vector3; normal: Vector3; uv: [number, number] }[] = [];
    for (let t = 0; t < tris(out.mesh); t++) {
      const cs = corners(out.mesh, t);
      const onSide =
        cs.every((c) => Math.abs(c.x - 0.5) < 1e-6) ||
        cs.every((c) => Math.abs(c.x + 0.5) < 1e-6) ||
        cs.every((c) => Math.abs(c.y - 1) < 1e-6) ||
        cs.every((c) => Math.abs(c.y - 2) < 1e-6);
      if (!onSide) continue;
      const [p0, p1, p2] = cs as [Vector3, Vector3, Vector3];
      const normal = p1.clone().sub(p0).cross(p2.clone().sub(p0)).normalize();
      const centre = p0.clone().add(p1).add(p2).divideScalar(3);
      const i = out.mesh.indices[t * 3]!;
      lining.push({ centre, normal, uv: [out.mesh.uvs[i * 2]!, out.mesh.uvs[i * 2 + 1]!] });
    }
    expect(lining).toHaveLength(8);
    for (const { centre, normal } of lining) {
      // The winding faces across the opening, towards its middle (x 0, y 1.5).
      const axis = Math.abs(normal.x) > 0.5 ? 'x' : 'y';
      expect(Math.abs(normal[axis])).toBeCloseTo(1, 6);
      expect(Math.sign(normal[axis])).toBe(Math.sign((axis === 'x' ? 0 : 1.5) - centre[axis]));
      expect(centre.z).toBeGreaterThan(0);
      expect(centre.z).toBeLessThan(0.12);
    }
    // Coloured like the wall's inside face (the wall piece's UV), not the window or the bar.
    for (const { uv } of lining) expect(uv[0]).toBeCloseTo(0.1, 6);
  });

  it('fails the build when the glazing bars are not the expected ones', () => {
    expect(() => cutHoles(mesh, [{ ...hole, bars: 2 }])).toThrow(/found 1 bars, expected 2/);
  });
});

describe('cleanup: steps and transforms', () => {
  it('clips a polygon to one side of an axis plane, interpolating every attribute', () => {
    const v = (x: number, u: number) => ({
      p: [x, 0, 0] as [number, number, number],
      n: [0, 0, 1] as [number, number, number],
      uv: [u, 0] as [number, number],
    });
    const out = clipPolygon([v(0, 0), v(2, 1), { ...v(0, 0), p: [0, 1, 0] }], 0, 1, -1);
    expect(out.map((o) => o.p[0])).toEqual([0, 1, 1, 0]);
    expect(out[1]!.uv[0]).toBeCloseTo(0.5, 6);
  });

  it('runs the steps in order and logs each', () => {
    const mesh = boxes([
      [0, 0, 0, 1, 1, 1],
      [2, 0, 0, 2.005, 1, 1],
    ]);
    const { mesh: out, stats } = runCleanup(mesh, [
      { kind: 'dropPieces', select: { region: {}, maxThickness: 0.01 }, triangles: 12 },
      { kind: 'trimPiece', select: { region: {} }, aboveY: 0.5 },
    ]);
    expect(Math.max(...Array.from(out.positions).filter((_, i) => i % 3 === 1))).toBeCloseTo(0.5);
    expect(stats.log).toHaveLength(2);
  });

  it('bakes a scale and a turn about +y into the mesh', async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const pos = doc
      .createAccessor()
      .setType('VEC3')
      .setArray(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]))
      .setBuffer(buffer);
    const mesh = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION', pos));
    doc.createScene().addChild(doc.createNode().setMesh(mesh));
    await doc.transform(placeStatic({ scale: 2, turnY: 180 }));
    const out = Array.from(mesh.listPrimitives()[0]!.getAttribute('POSITION')!.getArray()!);
    [-2, 0, 0, 0, 2, 0, 0, 0, -2].forEach((v, k) => expect(out[k]).toBeCloseTo(v, 6));
  });

  it('averages texels round a UV but skips the black atlas gaps', () => {
    // 4 × 1 image: green, green, black, black.
    const data = new Uint8Array([0, 200, 0, 255, 0, 100, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]);
    expect(sampleArea({ data, width: 4, height: 1 }, 0.3, 0.5, 1)).toEqual([0, 150, 0]);
  });

  it('bakes the texture into vertex colours and drops the texture and UVs', async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (type: 'VEC2' | 'VEC3', array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const texture = doc
      .createTexture()
      .setImage(new Uint8Array([1]))
      .setMimeType('image/png');
    const material = doc.createMaterial().setBaseColorTexture(texture);
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', new Float32Array(9)))
      .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array([0.1, 0, 0.1, 0, 0.9, 0])))
      .setMaterial(material);
    doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(prim)));
    // 8 × 1 image: four white texels, then four red.
    const white = [255, 255, 255, 255];
    const red = [255, 0, 0, 255];
    const data = new Uint8Array([
      ...white,
      ...white,
      ...white,
      ...white,
      ...red,
      ...red,
      ...red,
      ...red,
    ]);
    const img = { data, width: 8, height: 1 };
    await doc.transform(bakeVertexColors({ decodeImage: async () => img }));
    const colors = Array.from(prim.getAttribute('COLOR_0')!.getArray()!);
    expect(colors.slice(0, 3)).toEqual([1, 1, 1]);
    expect(colors.slice(6, 9)).toEqual([1, 0, 0]);
    expect(prim.getAttribute('TEXCOORD_0')).toBeNull();
    expect(material.getBaseColorTexture()).toBeNull();
  });
});

describe('shipped set-piece config (T-055)', () => {
  it('cuts the cabin windows where the game lights their sills', () => {
    const cabin = ASSETS.find((a) => a.id === 'cabin')!;
    const step = cabin.cleanup?.find((s) => s.kind === 'cutHole');
    if (step?.kind !== 'cutHole') throw new Error('cabin has no cutHole step');
    const s = cabin.scale;
    if (typeof s !== 'number') throw new Error('cabin has no uniform scale');
    step.holes.forEach((h, i) => {
      const sill = CABIN_MODEL.sills[i]!;
      // Raw → shipped: x × scale (the model is centred on x = 0), y from the raw base at −0.420.
      expect(sill.x[0]).toBeCloseTo(h.x[0] * s, 2);
      expect(sill.x[1]).toBeCloseTo(h.x[1] * s, 2);
      expect(sill.y).toBeCloseTo((h.y[0] + 0.42) * s, 2);
    });
  });
});

describe("Snowall's camera, split off the pole (2026-11-29)", () => {
  const pole = ASSETS.find((a) => a.id === 'snowall-pole')!;
  const step = pole.cleanup?.find((s) => s.kind === 'splitPart');
  if (step?.kind !== 'splitPart') throw new Error('snowall-pole has no splitPart step');
  // The raw pieces' boxes, measured: trimmed pole, panel, camera (sinking 1 cm into the panel), base.
  const raw = boxes([
    [-0.075, -0.459, -0.073, 0.071, 0.02, 0.072],
    [-0.358, 0.006, -0.069, 0.356, 0.389, 0.069],
    [-0.066, 0.379, -0.065, 0.06, 0.5, 0.064],
    [-0.121, -0.5, -0.119, 0.117, -0.433, 0.119],
  ]);

  it('takes the camera alone: the one piece whose centre is above the panel', () => {
    const out = splitPart(raw, step.select, step.belowY, 12);
    const ys = Array.from(out.part.positions).filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(0.379, 6);
    expect(Math.max(...ys)).toBeCloseTo(0.5, 6);
    expect(tris(out.mesh)).toBe(36);
  });

  it('keeps the texture (the lens is paint) under plain white, and checks its triangles', () => {
    expect(step.material).toMatchObject({ color: '#ffffff', keepTexture: true });
    expect(step.triangles).toBe(378);
    // It runs after the pole's trim: split steps come last.
    expect(pole.cleanup!.at(-1)).toBe(step);
  });

  it('agrees with where the game looks for it and turns it', () => {
    const s = pole.scale;
    if (typeof s !== 'number') throw new Error('snowall-pole has no uniform scale');
    const { camera } = SNOWALL_POLE_MODEL;
    // Raw → shipped: y (+0.500, the base's underside) × 3.3.
    expect(camera.above).toBeCloseTo((step.select!.region.y![0] + 0.5) * s, 2);
    expect(camera.pivot[1]).toBeCloseTo((0.379 + 0.5) * s, 2);
    expect(camera.pivot[1]).toBeLessThan(camera.above);
  });
});

describe('shipped palette tints (T-057)', () => {
  const tints = (id: string) =>
    (ASSETS.find((a) => a.id === id)?.cleanup ?? []).flatMap((s) =>
      s.kind === 'tintPieces' ? [s.color] : [],
    );

  it("paints the hangar shell's gold trims gold and its arches cream, from the palette", () => {
    expect(tints('hangar-shell')).toEqual([PALETTE.gold, PALETTE.gold, PALETTE.cream]);
  });

  it("paints the cabin's roof and chimney snow cream", () => {
    expect(tints('cabin')).toEqual([PALETTE.cream, PALETTE.cream]);
  });
});
