import { fileURLToPath } from 'node:url';
import { Document, type Node as GltfNode, type TypedArray } from '@gltf-transform/core';
import { createPoser } from '../../src/world/characterRig';
import {
  MARY_BUZZ,
  MARY_CALM,
  MARY_IDLE,
  MARY_PHONE,
  MARY_REST,
  MARY_STOP,
  MARY_WALK,
} from '../../src/world/poses/mary';
import { PIP_JUMP, PIP_REST, PIP_WALK, PIP_WORRY } from '../../src/world/poses/pip';
import type { Clip, Pose } from '../../src/world/poses/pose';
import {
  REINDEER_HEAD_DOWN,
  REINDEER_HEAD_UP,
  REINDEER_HOP,
  REINDEER_IDLE,
  REINDEER_JOINTS,
  REINDEER_LOCKED,
  REINDEER_TROT,
} from '../../src/world/poses/reindeer';
import {
  SANTA_IDLE,
  SANTA_KNOCK,
  SANTA_REST,
  SANTA_WALK,
  SANTA_WAVE,
} from '../../src/world/poses/santa';
import { ASSETS } from './config';
import { createIO } from './io';
import { Bone, Matrix4, Object3D, Triangle, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  pieceParts,
  pieceRig,
  splitParts,
  splitPartsRig,
  straighten,
  triangulatePolygon,
  type PieceRigProfile,
  type RigInput,
  type SplitRigProfile,
} from './rig';

/** Mary's bind-pose joints (metres), from the T-051 rig. */
const JOINTS: [string, number, number, number][] = [
  ['Hips', 0, 0.654, 0.005],
  ['Spine02', 0, 0.756, -0.006],
  ['Spine01', 0, 0.858, -0.017],
  ['Spine', 0, 0.963, -0.027],
  ['neck', 0, 1.031, -0.035],
  ['Head', 0, 1.095, -0.041],
  ['head_end', 0.018, 1.455, -0.012],
  ['headfront', 0, 1.095, 0.116],
  ['LeftShoulder', 0.035, 0.99, -0.03],
  ['LeftArm', 0.176, 0.99, -0.011],
  ['LeftForeArm', 0.338, 0.952, -0.026],
  ['LeftHand', 0.532, 0.952, -0.028],
  ['RightShoulder', -0.035, 0.99, -0.03],
  ['RightArm', -0.173, 0.99, -0.011],
  ['RightForeArm', -0.356, 0.955, -0.026],
  ['RightHand', -0.549, 0.948, -0.029],
  ['LeftUpLeg', 0.081, 0.592, 0.005],
  ['LeftLeg', 0.121, 0.348, 0.043],
  ['LeftFoot', 0.128, 0.13, 0.055],
  ['LeftToeBase', 0.157, 0.048, 0.118],
  ['RightUpLeg', -0.087, 0.593, 0.005],
  ['RightLeg', -0.131, 0.351, 0.043],
  ['RightFoot', -0.142, 0.134, 0.054],
  ['RightToeBase', -0.166, 0.048, 0.118],
];
const NAMES = JOINTS.map((j) => j[0]);
const POS = JOINTS.map(([, x, y, z]) => new Vector3(x, y, z));
const idx = (name: string) => NAMES.indexOf(name);

const PROFILE: SplitRigProfile = {
  torsoBoxes: [{ x: [0.05, 0.4], y: [0.42, 0.85] }],
  chestY: 0.85,
  armMinY: 0.8,
  torsoBand: [0.7, 0.86],
  balls: ['LeftArm'],
  ballProbe: 0.08,
};

/** A mesh builder: tubes and boxes, each vertex weighted to its nearest joint (like a skinner). */
function builder() {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const joints: number[] = [];
  const weights: number[] = [];
  const indices: number[] = [];
  const skinnable = [
    'Hips',
    'Spine',
    'Head',
    'LeftArm',
    'LeftForeArm',
    'LeftHand',
    'LeftUpLeg',
    'LeftLeg',
    'LeftFoot',
  ];
  function vertex(p: Vector3, n: Vector3, u: number, v: number, joint?: string) {
    let best = joint ? idx(joint) : 0;
    if (!joint) {
      let bd = Infinity;
      for (const name of skinnable) {
        const d = POS[idx(name)]!.distanceTo(p);
        if (d < bd) {
          bd = d;
          best = idx(name);
        }
      }
    }
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uvs.push(u, v);
    joints.push(best, 0, 0, 0);
    weights.push(0.8, 0.2, 0, 0);
    return positions.length / 3 - 1;
  }
  /** Closed-side tube from a to b (8 around, `along` rings). */
  function tube(a: Vector3, b: Vector3, r: number, along: number) {
    const axis = b.clone().sub(a).normalize();
    const side = Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const e1 = side.clone().cross(axis).normalize();
    const e2 = axis.clone().cross(e1).normalize();
    const ring: number[][] = [];
    for (let j = 0; j <= along; j++) {
      const c = a.clone().lerp(b, j / along);
      const row: number[] = [];
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        const n = e1.clone().multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t));
        row.push(vertex(c.clone().addScaledVector(n, r), n, i / 8, j / along));
      }
      ring.push(row);
    }
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < 8; i++) {
        const [p, q, s, t] = [
          ring[j]![i]!,
          ring[j]![(i + 1) % 8]!,
          ring[j + 1]![i]!,
          ring[j + 1]![(i + 1) % 8]!,
        ];
        indices.push(p, q, t, p, t, s);
      }
    }
    return ring;
  }
  /** A loose box (its own component) weighted to `joint`. */
  function box(c: Vector3, h: number, joint: string) {
    const n = new Vector3(0, 0, 1);
    const v = [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ].map(([x, y]) => vertex(new Vector3(c.x + x!, c.y + y!, c.z), n, 0.5, 0.5, joint));
    indices.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!);
  }
  function input(): RigInput {
    return {
      positions: Float32Array.from(positions),
      normals: Float32Array.from(normals),
      uvs: Float32Array.from(uvs),
      joints,
      weights,
      indices,
      jointNames: NAMES,
      jointPositions: POS.map((p) => p.clone()),
    };
  }
  return { tube, box, indices, input };
}

/** Body: torso + head column, a left arm and a left leg, welded into one component. */
function humanoid() {
  const b = builder();
  const torso = b.tube(new Vector3(0.1, 0.5, 0), new Vector3(0.1, 1.3, 0), 0.06, 16);
  const arm = b.tube(new Vector3(0.1, 0.97, 0), new Vector3(0.62, 0.95, 0), 0.04, 26);
  const leg = b.tube(new Vector3(0.1, 0.62, 0.02), new Vector3(0.12, 0.02, 0.06), 0.045, 24);
  // A hood fold past the shoulder plane, joined to the torso only.
  const fold = b.tube(new Vector3(0.15, 0.9, -0.05), new Vector3(0.26, 0.9, -0.05), 0.01, 2);
  // Weld the limbs (and the fold) to the torso through shared vertices: one body component.
  b.indices.push(torso[9]![0]!, arm[0]![0]!, arm[0]![1]!, torso[2]![0]!, leg[0]![0]!, leg[0]![1]!);
  b.indices.push(torso[8]![0]!, fold[0]![0]!, fold[0]![1]!);
  b.box(new Vector3(0, 1.2, 0.12), 0.02, 'Head'); // glasses
  b.box(new Vector3(0.2, 0.6, 0.1), 0.05, 'LeftUpLeg'); // bag on the hip
  b.box(new Vector3(0.58, 0.95, 0.05), 0.02, 'LeftHand'); // a mitten piece
  return b.input();
}

const triArea = (p: ArrayLike<number>, a: number, b: number, c: number) => {
  const v = (i: number) => new Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  return (
    v(b)
      .sub(v(a))
      .cross(v(c).sub(v(a)))
      .length() / 2
  );
};

describe('split-part rig', () => {
  const input = humanoid();
  const out = splitParts(input, PROFILE);
  const P = (v: number) =>
    new Vector3(out.positions[v * 3], out.positions[v * 3 + 1], out.positions[v * 3 + 2]);
  const verticesOf = (name: string) =>
    [...out.joint.keys()].filter((v) => out.joint[v] === idx(name));

  it('puts every triangle on one joint', () => {
    for (let t = 0; t < out.indices.length; t += 3) {
      const [a, b, c] = [out.indices[t]!, out.indices[t + 1]!, out.indices[t + 2]!];
      expect(out.joint[b]).toBe(out.joint[a]);
      expect(out.joint[c]).toBe(out.joint[a]);
    }
  });

  it('cuts the arm exactly on the elbow and wrist planes', () => {
    const a = POS[idx('LeftArm')]!;
    const d = POS[idx('LeftHand')]!.clone().sub(a).normalize();
    const elbow = POS[idx('LeftForeArm')]!.clone().sub(a).dot(d);
    const wrist = POS[idx('LeftHand')]!.clone().sub(a).dot(d);
    const s = (v: number) => P(v).sub(a).dot(d);
    const eps = 1e-5;
    const fore = verticesOf('LeftForeArm');
    expect(fore.length).toBeGreaterThan(0);
    for (const v of fore) {
      expect(s(v)).toBeGreaterThanOrEqual(elbow - eps);
      expect(s(v)).toBeLessThanOrEqual(wrist + eps);
    }
    // Some forearm vertices lie exactly on each plane: the cut was clipped, not rounded to edges.
    expect(fore.some((v) => Math.abs(s(v) - elbow) < eps)).toBe(true);
    expect(fore.some((v) => Math.abs(s(v) - wrist) < eps)).toBe(true);
  });

  describe('caps', () => {
    const a = POS[idx('LeftArm')]!;
    const d = POS[idx('LeftHand')]!.clone().sub(a).normalize();
    const elbow = POS[idx('LeftForeArm')]!.clone().sub(a).dot(d);
    const onElbow = (v: number) => Math.abs(P(v).sub(a).dot(d) - elbow) < 1e-5;
    const surface = out.stats.triangles - out.stats.capTriangles - out.stats.ballTriangles;
    const capTris = (name: string) => {
      const tris: number[][] = [];
      for (let t = surface; t < surface + out.stats.capTriangles; t++) {
        const tri = [out.indices[t * 3]!, out.indices[t * 3 + 1]!, out.indices[t * 3 + 2]!];
        if (out.joint[tri[0]!] === idx(name) && tri.every(onElbow)) tris.push(tri);
      }
      return tris;
    };

    it('closes both sides of the elbow cut with a flat polygon on the plane', () => {
      // The tube's cross-section: a regular octagon of radius 0.04, slightly slanted by the cut.
      const octagon = 2 * Math.SQRT2 * 0.04 ** 2;
      for (const name of ['LeftArm', 'LeftForeArm']) {
        const tris = capTris(name);
        expect(tris.length).toBeGreaterThan(0);
        const area = tris.reduce((s, [x, y, z]) => s + triArea(out.positions, x!, y!, z!), 0);
        expect(area / octagon).toBeGreaterThan(0.98);
        expect(area / octagon).toBeLessThan(1.05);
      }
    });

    it('faces each cap out of its own part', () => {
      const facing = (name: string) =>
        capTris(name).map(([x, y, z]) =>
          P(y!)
            .sub(P(x!))
            .cross(P(z!).sub(P(x!)))
            .normalize()
            .dot(d),
        );
      // The upper arm's cap faces down the arm, the forearm's faces back up it.
      for (const f of facing('LeftArm')) expect(f).toBeGreaterThan(0.99);
      for (const f of facing('LeftForeArm')) expect(f).toBeLessThan(-0.99);
      for (const t of capTris('LeftArm')) {
        for (const v of t)
          expect(new Vector3(...out.normals.slice(v * 3, v * 3 + 3)).dot(d)).toBeGreaterThan(0.99);
      }
    });

    it('leaves no open edge on a cut plane: every cut edge borders a cap of its part', () => {
      const surfaceTris = (name: string) => {
        const tris: number[][] = [];
        for (let t = 0; t < surface; t++) {
          const tri = [out.indices[t * 3]!, out.indices[t * 3 + 1]!, out.indices[t * 3 + 2]!];
          if (out.joint[tri[0]!] === idx(name)) tris.push(tri);
        }
        return tris;
      };
      /** Barycentric test, with a small tolerance for points on an edge. */
      const inside = (p: Vector3, [x, y, z]: number[]) => {
        const [A, B, C] = [P(x!), P(y!), P(z!)];
        const v0 = C.clone().sub(A);
        const v1 = B.clone().sub(A);
        const v2 = p.clone().sub(A);
        const [d00, d01, d02, d11, d12] = [
          v0.dot(v0),
          v0.dot(v1),
          v0.dot(v2),
          v1.dot(v1),
          v1.dot(v2),
        ];
        const inv = 1 / (d00 * d11 - d01 * d01);
        const u = (d11 * d02 - d01 * d12) * inv;
        const v = (d00 * d12 - d01 * d02) * inv;
        return u >= -1e-3 && v >= -1e-3 && u + v <= 1 + 1e-3;
      };
      for (const name of ['LeftArm', 'LeftForeArm']) {
        const caps = capTris(name);
        let edges = 0;
        for (const tri of surfaceTris(name)) {
          for (let k = 0; k < 3; k++) {
            const [x, y] = [tri[k]!, tri[(k + 1) % 3]!];
            if (!onElbow(x) || !onElbow(y)) continue;
            edges++;
            const mid = P(x).add(P(y)).multiplyScalar(0.5);
            expect(caps.some((c) => inside(mid, c))).toBe(true);
          }
        }
        expect(edges).toBeGreaterThan(0);
      }
    });
  });

  it('cuts the leg on the knee plane and keeps the shin between knee and ankle', () => {
    const k = POS[idx('LeftLeg')]!;
    const h = POS[idx('LeftUpLeg')]!;
    const f = POS[idx('LeftFoot')]!;
    const th = k.clone().sub(h).normalize();
    const sh = f.clone().sub(k).normalize();
    const kn = th.clone().add(sh).normalize();
    for (const v of verticesOf('LeftLeg')) {
      expect(P(v).sub(k).dot(kn)).toBeGreaterThanOrEqual(-1e-5);
      expect(P(v).sub(f).dot(sh)).toBeLessThanOrEqual(1e-5);
    }
  });

  it('keeps the surface: clipping neither loses nor adds area', () => {
    const before = (() => {
      let s = 0;
      for (let t = 0; t < input.indices.length; t += 3) {
        s += triArea(
          input.positions,
          input.indices[t]!,
          input.indices[t + 1]!,
          input.indices[t + 2]!,
        );
      }
      return s;
    })();
    // Caps, then balls, are appended after the clipped surface.
    expect(out.stats.ballTriangles).toBe(12 * (8 - 1) * 2);
    const surface = out.stats.triangles - out.stats.capTriangles - out.stats.ballTriangles;
    let after = 0;
    for (let t = 0; t < surface * 3; t += 3) {
      after += triArea(out.positions, out.indices[t]!, out.indices[t + 1]!, out.indices[t + 2]!);
    }
    expect(after).toBeCloseTo(before, 6);
  });

  it('gives loose pieces one joint each by the profile rules', () => {
    const jointAt = (x: number, y: number, z: number) => {
      const v = [...out.joint.keys()].find((i) => P(i).distanceTo(new Vector3(x, y, z)) < 1e-4);
      return v === undefined ? undefined : NAMES[out.joint[v]!];
    };
    expect(jointAt(0.02, 1.22, 0.12)).toBe('Head'); // glasses: above the neck
    expect(jointAt(0.25, 0.65, 0.1)).toBe('Hips'); // bag: inside the torso box
    expect(jointAt(0.6, 0.97, 0.05)).toBe('LeftHand'); // mitten: its own majority
  });

  it('moves an island past a cut back to the part around it', () => {
    expect(out.stats.islands).toBeGreaterThan(0);
    const tip = [...out.joint.keys()].filter(
      (v) =>
        Math.abs(P(v).x - 0.26) < 1e-4 && P(v).distanceTo(new Vector3(0.26, 0.9, -0.05)) < 0.02,
    );
    expect(tip.length).toBeGreaterThan(0);
    for (const v of tip) expect(NAMES[out.joint[v]!]).toBe('Hips');
  });

  it('fuses the spine into the torso and adds a shoulder ball', () => {
    expect(verticesOf('Spine')).toHaveLength(0);
    expect(out.stats.parts.map((p) => p.joint)).toEqual(
      expect.arrayContaining([
        'Hips',
        'Head',
        'LeftArm',
        'LeftForeArm',
        'LeftHand',
        'LeftUpLeg',
        'LeftLeg',
        'LeftFoot',
      ]),
    );
    expect(out.stats.balls).toHaveLength(1);
    expect(out.stats.balls[0]!.radius).toBeGreaterThan(0.02);
    expect(out.stats.cutTriangles).toBeGreaterThan(0);
  });

  it('is deterministic', () => {
    const again = splitParts(humanoid(), PROFILE);
    expect(again.positions).toEqual(out.positions);
    expect(again.indices).toEqual(out.indices);
    expect(again.joint).toEqual(out.joint);
  });
});

describe('split-part rig: cuts bounded by more than a plane (T-057)', () => {
  const pointsOf = (out: ReturnType<typeof splitParts>, names: string[]) =>
    [...out.joint.keys()]
      .filter((v) => names.map(idx).includes(out.joint[v]!))
      .map(
        (v) =>
          new Vector3(out.positions[v * 3], out.positions[v * 3 + 1], out.positions[v * 3 + 2]),
      );

  it('clips the arm round its radius, so no triangle crosses it whole', () => {
    // The arm tube runs about 2 cm off the shoulder-to-wrist line: a 3.5 cm radius splits its
    // surface lengthwise into an inner strip (arm) and an outer one (torso).
    const r = 0.035;
    const out = splitParts(humanoid(), { ...PROFILE, armRadius: r, balls: [] });
    const a = POS[idx('LeftArm')]!;
    const d = POS[idx('LeftHand')]!.clone().sub(a).normalize();
    const elbow = POS[idx('LeftForeArm')]!.clone().sub(a).dot(d);
    const dist = (p: Vector3) => p.clone().sub(a).cross(d).length();
    // Between the shoulder cut and the elbow (where the forearm, with no torso cut, takes over).
    const s0 = out.stats.shoulderCutOffset[0]!;
    const upper = (p: Vector3) => {
      const s = p.clone().sub(a).dot(d);
      return s > s0 + 0.005 && s < elbow - 0.02 && p.y > PROFILE.armMinY;
    };
    const arm = pointsOf(out, ['LeftArm']).filter(upper);
    const torso = pointsOf(out, ['Hips']).filter(upper);
    expect(arm.length).toBeGreaterThan(0);
    expect(torso.length).toBeGreaterThan(0);
    // Clipping interpolates the distance along each edge: the seam lies on the cylinder within a
    // few millimetres on these coarse 8-sided tubes, on both sides. (Whole triangles, as before
    // T-057, put tube vertices 2 cm off the axis on the torso.)
    const tol = 0.004;
    for (const p of arm) expect(dist(p)).toBeLessThan(r + tol);
    for (const p of torso) expect(dist(p)).toBeGreaterThan(r - tol);
    expect(arm.some((p) => Math.abs(dist(p) - r) < tol)).toBe(true);
    expect(torso.some((p) => Math.abs(dist(p) - r) < tol)).toBe(true);
  });

  it('keeps a collar behind the neck on the torso, cut level at its top', () => {
    const collar = { centre: [0.1, 0] as [number, number], radius: 0.03, behindZ: 0, top: 1.1 };
    const out = splitParts(humanoid(), { ...PROFILE, collar, balls: [] });
    const neckY = POS[idx('neck')]!.y;
    const band = (p: Vector3) => p.y > neckY + 0.005 && p.y < collar.top - 0.005;
    const head = pointsOf(out, ['Head']);
    const torso = pointsOf(out, ['Hips']);
    // Behind and in the band: torso only. In front: still the head.
    expect(head.some((p) => band(p) && p.z < -0.01)).toBe(false);
    expect(torso.some((p) => band(p) && p.z < -0.01)).toBe(true);
    expect(head.some((p) => band(p) && p.z > 0.01)).toBe(true);
    // The cut at the collar's top is clipped exactly.
    expect(torso.some((p) => Math.abs(p.y - collar.top) < 1e-5 && p.z < 0)).toBe(true);
  });

  it('keeps a hem below the hip joint on the torso, cut level under it (T-095)', () => {
    // The leg tube starts at 0.62 m, above the hip joint (0.592 m), like the bottom band of a
    // hoodie that a cut through the hip joint would swing with the thigh.
    const hemY = 0.55;
    const out = splitParts(humanoid(), { ...PROFILE, hemY, balls: [] });
    const thigh = pointsOf(out, ['LeftUpLeg']);
    const torsoLow = pointsOf(out, ['Hips']).filter((p) => p.y < POS[idx('LeftUpLeg')]!.y);
    expect(thigh.length).toBeGreaterThan(0);
    for (const p of thigh) expect(p.y).toBeLessThanOrEqual(hemY + 1e-5);
    // Between the cut and the hip joint the band rides the torso; both sides of the level cut
    // are clipped exactly on it.
    expect(torsoLow.some((p) => p.y > hemY + 0.01)).toBe(true);
    expect(torsoLow.some((p) => Math.abs(p.y - hemY) < 1e-5)).toBe(true);
    expect(thigh.some((p) => Math.abs(p.y - hemY) < 1e-5)).toBe(true);
  });

  it("cuts Mary's hips under her hoodie's hem, never through the hip joints (T-095)", () => {
    const mary = ASSETS.find((a) => a.id === 'mary')!.rig!;
    // The hem's lowest edge, measured by texture colour, is 0.556 m at the front.
    expect(mary.hemY).toBeDefined();
    expect(mary.hemY!).toBeLessThan(0.556);
    expect(mary.hemY!).toBeGreaterThan(POS[idx('LeftLeg')]!.y);
  });
});

describe('cap outline helpers', () => {
  const up = new Vector3(0, 1, 0);
  // An L-shaped (concave) outline in the x/z plane, counter-clockwise seen from above (+y).
  const L = [
    [0, 0],
    [0, 2],
    [1, 2],
    [1, 1],
    [2, 1],
    [2, 0],
  ].map(([x, z]) => new Vector3(x, 0, z));

  it('triangulates a concave loop without covering its notch', () => {
    const tris = triangulatePolygon(L, up)!;
    expect(tris).toHaveLength((L.length - 2) * 3);
    let area = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const [a, b, c] = [L[tris[t]!]!, L[tris[t + 1]!]!, L[tris[t + 2]!]!];
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      // Every triangle keeps the loop's winding (faces +y) …
      expect(n.y).toBeGreaterThan(0);
      area += n.length() / 2;
      // … and none reaches into the notch (x > 1 and z > 1).
      const centre = a.clone().add(b).add(c).divideScalar(3);
      expect(centre.x > 1 && centre.z > 1).toBe(false);
    }
    expect(area).toBeCloseTo(3, 9);
  });

  it('returns null for a loop that crosses itself', () => {
    const bow = [
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
    ].map(([x, z]) => new Vector3(x, 0, z));
    expect(triangulatePolygon(bow, up)).toBeNull();
  });

  it('drops points on a straight run and keeps corners', () => {
    const square = [
      [0, 0],
      [0, 0.5],
      [0, 1],
      [1, 1],
      [1, 0],
      [0.5, 0],
    ].map(([x, z]) => new Vector3(x, 0, z));
    expect(straighten(square).map((p) => [p.x, p.z])).toEqual([
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
    ]);
  });
});

describe('splitPartsRig transform', () => {
  it('writes one skinned primitive with 100 % weights, no tangents and no morph targets', async () => {
    const input = humanoid();
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (type: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR', array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const n = input.positions.length / 3;
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', input.positions))
      .setAttribute('NORMAL', acc('VEC3', input.normals))
      .setAttribute('TEXCOORD_0', acc('VEC2', input.uvs))
      .setAttribute('TANGENT', acc('VEC4', new Float32Array(n * 4)))
      .setAttribute('JOINTS_0', acc('VEC4', Uint8Array.from(input.joints as number[])))
      .setAttribute('WEIGHTS_0', acc('VEC4', Float32Array.from(input.weights as number[])))
      .setIndices(acc('SCALAR', Uint16Array.from(input.indices as number[])))
      .addTarget(
        doc.createPrimitiveTarget().setAttribute('POSITION', acc('VEC3', new Float32Array(n * 3))),
      );
    const ibm = new Float32Array(NAMES.length * 16);
    const skin = doc.createSkin();
    NAMES.forEach((name, j) => {
      const p = POS[j]!;
      skin.addJoint(doc.createNode(name).setTranslation([p.x, p.y, p.z]));
      new Matrix4()
        .makeTranslation(p)
        .invert()
        .toArray(ibm, j * 16);
    });
    skin.setInverseBindMatrices(acc('VEC4', ibm).setType('MAT4'));
    doc
      .createScene()
      .addChild(doc.createNode('body').setMesh(doc.createMesh().addPrimitive(prim)).setSkin(skin));

    await doc.transform(splitPartsRig({ profile: PROFILE }));

    const out = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    expect(out.listSemantics().sort()).toEqual([
      'JOINTS_0',
      'NORMAL',
      'POSITION',
      'TEXCOORD_0',
      'WEIGHTS_0',
    ]);
    expect(out.listTargets()).toHaveLength(0);
    const w = out.getAttribute('WEIGHTS_0')!;
    const el: number[] = [];
    for (let i = 0; i < w.getCount(); i++) expect(w.getElement(i, el)).toEqual([1, 0, 0, 0]);
  });
});

describe('piece rig (unrigged models built from separate pieces)', () => {
  /** Axis-aligned boxes as separate pieces (8 corners, 12 triangles each), in raw units. */
  function pieces(boxes: [number, number, number, number, number, number][]) {
    const positions: number[] = [];
    const indices: number[] = [];
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      const base = positions.length / 3;
      for (const x of [x0, x1])
        for (const y of [y0, y1]) for (const z of [z0, z1]) positions.push(x, y, z);
      const quads = [
        [0, 1, 3, 2],
        [4, 6, 7, 5],
        [0, 4, 5, 1],
        [2, 3, 7, 6],
        [0, 2, 6, 4],
        [1, 5, 7, 3],
      ];
      for (const [a, b, c, d] of quads)
        indices.push(...[a!, b!, c!, a!, c!, d!].map((k) => base + k));
    }
    return { positions: Float32Array.from(positions), indices };
  }
  // A 1-unit-long toy: body, head, one leg, its hoof (touching the leg, but its own piece).
  const raw = pieces([
    [-0.2, -0.2, -0.5, 0.2, 0.2, 0.3], // body
    [-0.1, 0.1, 0.25, 0.1, 0.5, 0.5], // head
    [0.05, -0.45, 0.1, 0.15, -0.05, 0.2], // leg
    [0.04, -0.5, 0.09, 0.16, -0.45, 0.21], // hoof
  ]);
  const PROFILE: PieceRigProfile = {
    scale: 2,
    joints: [
      { name: 'Body', pivot: [0, 0.6, 0], regions: [{ y: [0.8, 1.2], z: [-0.5, 0.2] }] },
      { name: 'Head', parent: 'Body', pivot: [0, 1.2, 0.6], regions: [{ y: [1.3, 2] }] },
      {
        name: 'Leg',
        parent: 'Body',
        pivot: [0.2, 0.8, 0.3],
        regions: [{ x: [0, 1], y: [0, 0.7] }],
      },
    ],
  };
  const out = pieceParts(raw, PROFILE);
  const at = (v: number) => [0, 1, 2].map((k) => out.positions[v * 3 + k]!);

  it('scales to metres and stands the model on y = 0, centred in x and z', () => {
    const n = out.positions.length / 3;
    const ys = Array.from({ length: n }, (_, v) => at(v)[1]!);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(2, 6);
    expect(out.stats.size).toEqual([0.8, 2, 2]);
    const zs = Array.from({ length: n }, (_, v) => at(v)[2]!);
    expect(Math.min(...zs) + Math.max(...zs)).toBeCloseTo(0, 6);
  });

  it('puts each piece on the joint whose region holds its centre, and the hoof with the leg', () => {
    expect(out.stats.parts.map((p) => [p.joint, p.pieces, p.triangles])).toEqual([
      ['Body', 1, 12],
      ['Head', 1, 12],
      ['Leg', 2, 24],
    ]);
    // Every vertex of a piece rides one joint; the lowest vertex (the hoof) is on the leg.
    let lowest = 0;
    for (let v = 0; v < out.joint.length; v++) if (at(v)[1]! < at(lowest)[1]!) lowest = v;
    expect(out.joint[lowest]).toBe(2);
  });

  it('fails the build on a piece that matches no part, or two', () => {
    const none = {
      ...PROFILE,
      joints: PROFILE.joints.map((j) => ({ ...j, regions: j.name === 'Leg' ? [] : j.regions })),
    };
    expect(() => pieceParts(raw, none)).toThrow(/matches no part/);
    const both = {
      ...PROFILE,
      joints: PROFILE.joints.map((j) =>
        j.name === 'Head' ? { ...j, regions: [{ y: [0, 2] as [number, number] }] } : j,
      ),
    };
    expect(() => pieceParts(raw, both)).toThrow(/matches Body and Head/);
  });

  it('writes a skinned mesh on axis-aligned bones at the pivots, 100 % weights', async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (type: 'VEC2' | 'VEC3' | 'SCALAR', array: TypedArray) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const n = raw.positions.length / 3;
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', raw.positions))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(n * 3)))
      .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(n * 2)))
      .setIndices(acc('SCALAR', Uint16Array.from(raw.indices)));
    const node = doc.createNode('mesh').setMesh(doc.createMesh().addPrimitive(prim));
    doc.createScene().addChild(node);

    await doc.transform(pieceRig({ profile: PROFILE }));

    const skin = node.getSkin()!;
    expect(skin.listJoints().map((j) => j.getName())).toEqual(['Body', 'Head', 'Leg']);
    const head = skin.listJoints()[1]!;
    expect(head.getParentNode()?.getName()).toBe('Body');
    expect(head.getWorldMatrix().slice(12, 15)).toEqual([0, 1.2, 0.6]);
    expect(head.getRotation()).toEqual([0, 0, 0, 1]);
    const ibm = skin.getInverseBindMatrices()!.getArray()!;
    // The head's inverse bind matrix undoes its pivot: a pure translation.
    [0, -1.2, -0.6].forEach((v, k) => expect(ibm[16 + 12 + k]).toBeCloseTo(v, 6));
    const out = node.getMesh()!.listPrimitives()[0]!;
    const w = out.getAttribute('WEIGHTS_0')!;
    const el: number[] = [];
    for (let i = 0; i < w.getCount(); i++) expect(w.getElement(i, el)).toEqual([1, 0, 0, 0]);
  });
});

it('builds the reindeer with exactly the joints its poses turn, Body first', () => {
  const profile = ASSETS.find((a) => a.id === 'reindeer')?.pieces;
  expect(profile?.joints.map((j) => j.name)).toEqual([...REINDEER_JOINTS]);
});

/*
 * The shipped rigs in every pose (T-096). These read the committed GLBs in public/assets (CI has
 * no raw sources, ADR 0008), pose them with the game's own createPoser and every key of every clip,
 * and skin each vertex rigidly (100 % on its part's joint, as the build writes it).
 */

/** A committed GLB, its skeleton as three bones, and a rigid skinner. */
async function shippedRig(path: string) {
  const doc = await (await createIO()).read(fileURLToPath(new URL(path, import.meta.url)));
  const root = doc.getRoot();
  const skin = root.listSkins()[0]!;
  const joints = skin.listJoints();
  const prim = root
    .listNodes()
    .find((n) => n.getSkin())!
    .getMesh()!
    .listPrimitives()[0]!;
  const read = (semantic: string) => {
    const a = prim.getAttribute(semantic)!;
    return Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, []));
  };
  const nodes = new Map<GltfNode, Object3D>();
  const make = (n: GltfNode): Object3D => {
    const o = joints.includes(n) ? new Bone() : new Object3D();
    o.name = n.getName();
    o.position.fromArray(n.getTranslation());
    o.quaternion.fromArray(n.getRotation());
    o.scale.fromArray(n.getScale());
    nodes.set(n, o);
    for (const c of n.listChildren()) o.add(make(c));
    return o;
  };
  const scene = new Object3D();
  for (const n of root.listScenes()[0]!.listChildren()) scene.add(make(n));
  // The inverse bind matrices also undo the meshopt quantization of the positions.
  const ibm = skin.getInverseBindMatrices()!.getArray()!;
  const inverseBind = joints.map((_, j) => new Matrix4().fromArray(ibm, j * 16));
  const bones = joints.map((j) => nodes.get(j)!);
  const raw = read('POSITION');
  const joint = read('JOINTS_0').map((e) => e[0]!);
  const indices = Array.from(prim.getIndices()!.getArray()!);
  const names = joints.map((j) => j.getName());
  /** Every vertex where the skeleton puts it now, metres in model space. */
  const skinned = () => {
    scene.updateMatrixWorld(true);
    const m = bones.map((b, j) => b.matrixWorld.clone().multiply(inverseBind[j]!));
    const out = new Float64Array(raw.length * 3);
    const v = new Vector3();
    raw.forEach((p, i) => {
      v.fromArray(p).applyMatrix4(m[joint[i]!]!);
      out.set([v.x, v.y, v.z], i * 3);
    });
    return out;
  };
  const bind = skinned();
  const bindJoints = bones.map((b) => new Vector3().setFromMatrixPosition(b.matrixWorld));
  /** The bind position of joint `name`, metres. */
  const at = (name: string) => bindJoints[names.indexOf(name)]!.clone();
  /** Vertex ids shared by vertices on one bind position (to 0.1 mm). */
  const key = (i: number) => [0, 1, 2].map((k) => Math.round(bind[i * 3 + k]! * 1e4)).join(',');
  const welded = new Map<string, number>();
  const weld = Int32Array.from({ length: joint.length }, (_, i) => {
    const k = key(i);
    if (!welded.has(k)) welded.set(k, welded.size);
    return welded.get(k)!;
  });
  return { scene, names, joint, indices, bind, weld, skinned, at };
}
type ShippedRig = Awaited<ReturnType<typeof shippedRig>>;

/** Every key of every clip, once, and the poses held outside clips. */
function everyPose<J extends string>(clips: Clip<J>[], held: Pose<J>[]): Pose<J>[] {
  return [...new Set([...clips.flatMap((c) => c.keys.map((k) => k.pose)), ...held])];
}

/** The connected piece (by welded position) of each vertex, and the largest piece, the body. */
function pieces(rig: ShippedRig) {
  const parent = Int32Array.from({ length: rig.weld.length }, (_, i) => i);
  const find = (a: number): number => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]!]!;
    return a;
  };
  for (let t = 0; t < rig.indices.length; t += 3) {
    const a = find(rig.weld[rig.indices[t]!]!);
    for (const k of [1, 2]) {
      const b = find(rig.weld[rig.indices[t + k]!]!);
      if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
    }
  }
  const piece = Int32Array.from(rig.weld, (w) => find(w));
  const size = new Map<number, number>();
  for (const p of piece) size.set(p, (size.get(p) ?? 0) + 1);
  const body = [...size.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  return { piece, body };
}

/**
 * How far point p lies outside the surface of the triangles `tris` (index triples into P): 0 when
 * it is inside. Each part is closed by its caps, so the sign of the winding number decides the
 * side: first over the triangles within R (enough near the surface), then, for a point that seems
 * more than 2 cm out, over all of them (a point deep inside a large piece). The distance is to the
 * nearest triangle, at most R.
 */
const R = 0.2;
function outside(P: Float64Array, p: Vector3, tris: readonly number[]): number {
  const [a, b, c, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const tri = new Triangle();
  const origin = new Vector3();
  const pass = (near: boolean) => {
    let winding = 0;
    let d = R;
    for (let t = 0; t < tris.length; t += 3) {
      a.fromArray(P, tris[t]! * 3).sub(p);
      b.fromArray(P, tris[t + 1]! * 3).sub(p);
      c.fromArray(P, tris[t + 2]! * 3).sub(p);
      const [la, lb, lc] = [a.length(), b.length(), c.length()];
      if (near && Math.min(la, lb, lc) > R) continue;
      const det = a.dot(q.copy(b).cross(c));
      const div = la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb;
      winding += Math.atan2(det, div) / (2 * Math.PI);
      if (near) d = Math.min(d, tri.set(a, b, c).closestPointToPoint(origin, q).length());
    }
    return { winding, d };
  };
  const { winding, d } = pass(true);
  if (winding > 0.25) return 0;
  if (d > 0.02 && pass(false).winding > 0.5) return 0;
  return d;
}

const point = (P: Float64Array, i: number) => new Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);

/** Each part's triangles (index triples), by joint index. */
function partTriangles(rig: ShippedRig) {
  const out = new Map<number, number[]>();
  for (let t = 0; t < rig.indices.length; t += 3) {
    const j = rig.joint[rig.indices[t]!]!;
    if (!out.has(j)) out.set(j, []);
    out.get(j)!.push(rig.indices[t]!, rig.indices[t + 1]!, rig.indices[t + 2]!);
  }
  return out;
}

/** Vertices on one bind position on two parts: the two sides of every cut. */
function seams(rig: ShippedRig): [number, number][] {
  const at = new Map<number, number[]>();
  rig.weld.forEach((w, i) => at.set(w, [...(at.get(w) ?? []), i]));
  const out: [number, number][] = [];
  for (const list of at.values())
    for (let a = 0; a < list.length; a++)
      for (const v of list.slice(a + 1))
        if (rig.joint[list[a]!] !== rig.joint[v]) out.push([list[a]!, v]);
  return out;
}

/**
 * The widest opening of each cut in a pose, by part pair (metres): how far a point of a cut loop
 * lies outside the part across the cut. Rigid parts open by angle × radius, and a cap shows the
 * opening as clay, so this is a tripwire on how far each cut opens, not a count of tears.
 */
function cutOpenings(rig: ShippedRig, pairs: [number, number][], P: Float64Array) {
  const tris = partTriangles(rig);
  const out: Record<string, number> = {};
  for (const [u, v] of pairs) {
    const [ju, jv] = [rig.joint[u]!, rig.joint[v]!];
    const key = [rig.names[ju], rig.names[jv]].sort().join('/');
    const [pu, pv] = [point(P, u), point(P, v)];
    const open =
      pu.distanceTo(pv) < 0.001
        ? 0
        : Math.max(outside(P, pv, tris.get(ju)!), outside(P, pu, tris.get(jv)!));
    out[key] = Math.max(out[key] ?? 0, open);
  }
  return out;
}

describe('shipped character rigs in every pose (T-096)', () => {
  const CHARACTERS = {
    mary: everyPose(
      [MARY_WALK, MARY_STOP, MARY_IDLE, MARY_PHONE, MARY_BUZZ],
      [MARY_REST, MARY_CALM],
    ),
    santa: everyPose([SANTA_IDLE, SANTA_WAVE, SANTA_KNOCK, SANTA_WALK], [SANTA_REST]),
    pip: everyPose([PIP_WALK, PIP_WORRY, PIP_JUMP], [PIP_REST]),
  };
  const profile = (id: string) => ASSETS.find((a) => a.id === id)!.rig!;
  const rigs = new Map<string, Promise<ShippedRig>>();
  const load = (id: string) => {
    if (!rigs.has(id)) rigs.set(id, shippedRig(`../../public/assets/characters/${id}.glb`));
    return rigs.get(id)!;
  };

  /**
   * How far each upper-arm part reaches from its shoulder–wrist line, bind pose. Pip's arm took the
   * sides of his tunic, out to 0.18 m, as wings when his arms rose; Santa's and Pip's arms are
   * bounded by `armRadius`. Mary's puffy sleeve and the hoodie beside it reach 0.143 m; a 0.11 m
   * radius left her hoodie's sides on the torso and showed four times the cap area (T-096).
   */
  const ARM_REACH = { mary: 0.145, santa: 0.19, pip: 0.1 };

  it.each(Object.entries(ARM_REACH))(
    "keeps %s's upper arms within %f m of the shoulder–wrist line",
    async (id, reach) => {
      const rig = await load(id);
      expect(profile(id).armRadius ?? reach).toBe(reach);
      for (const side of ['Left', 'Right']) {
        const a = rig.at(`${side}Arm`);
        const d = rig.at(`${side}Hand`).sub(a).normalize();
        const part = rig.names.indexOf(`${side}Arm`);
        let far = 0;
        for (let i = 0; i < rig.joint.length; i++)
          if (rig.joint[i] === part)
            far = Math.max(far, point(rig.bind, i).sub(a).cross(d).length());
        // An island moved back to the arm (rig.ts) may sit a few millimetres past the cut.
        expect(far).toBeLessThan(reach + 0.005);
        expect(far).toBeGreaterThan(reach - 0.02);
      }
    },
    20_000,
  );

  it("keeps Pip's gold cuffs on his arms and his tunic's sides on his torso (T-096)", () => {
    // Measured from the raw model's texture: the cuff reaches 0.093 m from the line (left arm,
    // right 0.088 m); the tunic's sides that rode the arm reached 0.18 m. Below 0.093 the cuff's
    // edge would stay on the torso as gold shards (T-057).
    const r = profile('pip').armRadius!;
    expect(r).toBeGreaterThanOrEqual(0.093 + 0.005);
    expect(r).toBeLessThanOrEqual(0.1);
  });

  it.each(['mary', 'santa', 'pip'])(
    "cuts %s's legs under the hem: no body surface above it rides a leg",
    async (id) => {
      const rig = await load(id);
      const hemY = profile(id).hemY!;
      const { piece, body } = pieces(rig);
      const legs = ['UpLeg', 'Leg', 'Foot'].flatMap((p) =>
        ['Left', 'Right'].map((s) => rig.names.indexOf(`${s}${p}`)),
      );
      const above = [...rig.joint.keys()].filter(
        (i) =>
          piece[i] === body && legs.includes(rig.joint[i]!) && rig.bind[i * 3 + 1]! > hemY + 0.001,
      );
      // Only the corners of the few triangles that touch three parts at the crotch, which the rig
      // leaves unclipped (2 to 6 per character); before T-095, Mary's hem band rode her thighs.
      expect(above.length).toBeLessThanOrEqual(6);
      for (const i of above) expect(rig.bind[i * 3 + 1]!).toBeLessThan(hemY + 0.03);
    },
    20_000,
  );

  /**
   * Today's widest opening of each cut over every key (metres, at least 2 mm over the measure,
   * rounded up to 5 mm). A pose or rig change that opens a cut further fails here: look at it on
   * magenta (docs/art/tear-audit/) and raise the bound only if it shows no tear. Pairs not listed
   * open under 5 mm. On the same measure Mary's hips before T-095 opened 0.114 m (now 0.045), and
   * Pip's shoulders with the tunic wings before T-096 0.138 m (now 0.089).
   */
  const OPENINGS: Record<keyof typeof CHARACTERS, Record<string, number>> = {
    mary: {
      'Head/Hips': 0.045,
      'Hips/LeftArm': 0.045,
      'Hips/LeftUpLeg': 0.05,
      'Hips/RightArm': 0.055,
      'Hips/RightUpLeg': 0.05,
      'LeftLeg/LeftUpLeg': 0.01,
      'LeftUpLeg/RightUpLeg': 0.105,
      'RightArm/RightForeArm': 0.08,
      'RightLeg/RightUpLeg': 0.01,
    },
    santa: {
      'Hips/LeftArm': 0.075,
      'Hips/LeftLeg': 0.125,
      'Hips/LeftUpLeg': 0.095,
      'Hips/RightArm': 0.15,
      'Hips/RightLeg': 0.125,
      'Hips/RightUpLeg': 0.095,
      'LeftArm/LeftForeArm': 0.05,
      'LeftFoot/LeftLeg': 0.03,
      'LeftLeg/LeftUpLeg': 0.05,
      'RightArm/RightForeArm': 0.14,
      'RightFoot/RightLeg': 0.025,
      'RightLeg/RightUpLeg': 0.055,
    },
    pip: {
      'Head/Hips': 0.035,
      'Hips/LeftArm': 0.095,
      'Hips/LeftLeg': 0.08,
      'Hips/LeftUpLeg': 0.07,
      'Hips/RightArm': 0.085,
      'Hips/RightLeg': 0.08,
      'Hips/RightUpLeg': 0.07,
      'LeftArm/LeftForeArm': 0.05,
      'LeftFoot/LeftLeg': 0.03,
      'LeftLeg/LeftUpLeg': 0.06,
      'LeftUpLeg/RightUpLeg': 0.1,
      'RightArm/RightForeArm': 0.05,
      'RightFoot/RightLeg': 0.025,
      'RightLeg/RightUpLeg': 0.05,
    },
  };

  it.each(Object.keys(CHARACTERS) as (keyof typeof CHARACTERS)[])(
    "opens no cut of %s further than today's widest, in any key",
    async (id) => {
      const rig = await load(id);
      const pairs = seams(rig);
      expect(pairs.length).toBeGreaterThan(500);
      const poser = createPoser(rig.scene);
      const widest: Record<string, number> = {};
      for (const pose of CHARACTERS[id]) {
        poser.apply(pose);
        for (const [k, v] of Object.entries(cutOpenings(rig, pairs, rig.skinned())))
          widest[k] = Math.max(widest[k] ?? 0, v);
      }
      for (const [pair, open] of Object.entries(widest))
        expect(open, pair).toBeLessThanOrEqual(OPENINGS[id][pair] ?? 0.005);
    },
    60_000,
  );

  /**
   * The reindeer has no cuts: Meshy built it from closed-off pieces whose open ends (leg tops, the
   * head's base, ear and antler roots) sit inside other pieces (ADR 0010). How far an open end
   * lies outside every other piece, widest per part over every key (metres, as OPENINGS). Two
   * show in the bind pose already: an edge at the muzzle (0.063 m) and one on the left hind thigh
   * (0.024 m, 0.038 m in the hop and trot); the body's open ends never leave the head and legs.
   */
  const REINDEER_OPEN_ENDS: Record<string, number> = {
    Head: 0.07,
    LeftFrontLeg: 0.02,
    LeftHindLeg: 0.045,
    RightFrontLeg: 0.025,
    RightHindLeg: 0.02,
  };

  it('keeps the open ends of the reindeer pieces inside other pieces, in every key', async () => {
    const rig = await shippedRig('../../public/assets/reindeer/reindeer.glb');
    const { piece } = pieces(rig);
    const uses = new Map<string, { n: number; a: number; b: number }>();
    for (let t = 0; t < rig.indices.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = rig.indices[t + k]!;
        const b = rig.indices[t + ((k + 1) % 3)]!;
        const key = [rig.weld[a]!, rig.weld[b]!].sort((x, y) => x - y).join(':');
        const u = uses.get(key);
        if (u) u.n++;
        else uses.set(key, { n: 1, a, b });
      }
    }
    const edges = [...uses.values()].filter((u) => u.n === 1);
    expect(edges.length).toBeGreaterThan(100);
    const others = new Map<number, number[]>();
    for (const { a } of edges) {
      if (others.has(piece[a]!)) continue;
      const t3: number[] = [];
      for (let t = 0; t < rig.indices.length; t += 3)
        if (piece[rig.indices[t]!] !== piece[a]) t3.push(...rig.indices.slice(t, t + 3));
      others.set(piece[a]!, t3);
    }
    const poser = createPoser(rig.scene, REINDEER_JOINTS, 'Body');
    const widest: Record<string, number> = {};
    const poses = everyPose(
      [REINDEER_IDLE, REINDEER_HOP, REINDEER_TROT],
      [REINDEER_LOCKED, REINDEER_HEAD_UP, REINDEER_HEAD_DOWN, { joints: {} }],
    );
    for (const pose of poses) {
      poser.apply(pose);
      const P = rig.skinned();
      for (const { a, b } of edges) {
        const mid = point(P, a).add(point(P, b)).multiplyScalar(0.5);
        const part = rig.names[rig.joint[a]!]!;
        widest[part] = Math.max(widest[part] ?? 0, outside(P, mid, others.get(piece[a]!)!));
      }
    }
    for (const [part, open] of Object.entries(widest))
      expect(open, part).toBeLessThanOrEqual(REINDEER_OPEN_ENDS[part] ?? 0.005);
  }, 60_000);
});
