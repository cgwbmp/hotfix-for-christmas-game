/**
 * Split-part rig (T-051 method B, ADR 0006), shipped as ONE skinned mesh with every vertex 100 % on
 * one joint: parts never deform, the standard AnimationMixer drives them, and the character stays
 * one draw call. Ported from tools/spike-t051/lib/mary.js (`partAssignment`, `makeSplit`).
 *
 * - Every joint maps to the joint its rigid part hangs from (MESHY_PART_JOINT): the spine chain and
 *   shoulders fuse into one torso on Hips, neck into Head, toes into the feet.
 * - Loose pieces (connected components other than the welded body) ride one joint each.
 * - The welded body is cut by planes through the joints; triangles that span a cut are clipped
 *   exactly on the plane, so seams are straight (dominant-bone cuts gave sawtooth seams).
 * - Small islands a cut leaves on the wrong side (a hood fold beyond the shoulder plane) go back to
 *   the part around them, so nothing floats off when a limb swings.
 * - Every cut is capped (T-053): each open loop a cut leaves on a part is closed by a flat polygon in
 *   that part's colour, so a swinging limb shows clay, not the inside of the shell.
 * - Ball meshes at chosen joints (the shoulders) fill the gap a swinging part opens.
 *
 * Vertices stay in bind space with the source's inverse bind matrices, so the skeleton is untouched
 * (all 24 Meshy joints keep their names for the pose data in src/world/poses/). Heights are metres
 * in bind pose.
 */
import type { Accessor, Document, Transform, TypedArray } from '@gltf-transform/core';
import { Primitive } from '@gltf-transform/core';
import { Matrix4, Vector3 } from 'three';

/** Meshy's 24-joint humanoid: every joint → the joint its rigid part hangs from. */
export const MESHY_PART_JOINT: Readonly<Record<string, string>> = {
  Hips: 'Hips',
  Spine02: 'Hips',
  Spine01: 'Hips',
  Spine: 'Hips',
  LeftShoulder: 'Hips',
  RightShoulder: 'Hips',
  neck: 'Head',
  Head: 'Head',
  head_end: 'Head',
  headfront: 'Head',
  LeftArm: 'LeftArm',
  LeftForeArm: 'LeftForeArm',
  LeftHand: 'LeftHand',
  RightArm: 'RightArm',
  RightForeArm: 'RightForeArm',
  RightHand: 'RightHand',
  LeftUpLeg: 'LeftUpLeg',
  LeftLeg: 'LeftLeg',
  LeftFoot: 'LeftFoot',
  LeftToeBase: 'LeftFoot',
  RightUpLeg: 'RightUpLeg',
  RightLeg: 'RightLeg',
  RightFoot: 'RightFoot',
  RightToeBase: 'RightFoot',
};

/** Per-character numbers (metres, bind pose), set in tools/assets/config.ts. */
export interface SplitRigProfile {
  /** Loose pieces lying fully inside one of these x/y boxes ride the torso (a bag and its tools). */
  torsoBoxes: { x: [number, number]; y: [number, number] }[];
  /** Loose pieces reaching above this height and not on an arm ride the torso (strap, drawstrings). */
  chestY: number;
  /** Body vertices above this height may belong to an arm (beyond the shoulder cut). */
  armMinY: number;
  /**
   * Body vertices further than this from the shoulder-to-wrist line stay on the torso (a round
   * belly or beard beside a lowered arm). Unset: no limit. With it, the arm is cut out along the
   * shoulder plane, this cylinder and `armMinY` together, each clipped exactly (T-057).
   */
  armRadius?: number;
  /** Height band of the torso silhouette under the arms; the shoulder cut sits where the sleeve clears it. */
  torsoBand: [number, number];
  /** Height of the horizontal neck cut. Unset: the neck joint. */
  neckY?: number;
  /**
   * A collar behind the neck (a hood rim) that stays on the torso (T-057): body surface above the
   * neck cut, behind `behindZ`, further than `radius` from the vertical axis through `centre`
   * (x, z) and lower than `top` rides the torso, so it does not lift with the head when she looks
   * down. Hair hanging at the sides (in front of `behindZ`) still rides the head.
   */
  collar?: { centre: [number, number]; radius: number; behindZ: number; top: number };
  /**
   * The head rides the torso as one rigid piece: no neck cut (a head sunk into the body, with the
   * beard over the chest, has no plane that separates it). Poses must not turn Head.
   */
  fuseHead?: boolean;
  /**
   * Height of a horizontal hip cut just under a coat or tunic hem: the skirt stays on the torso and
   * only the legs below it swing (each still pivots at its hip joint). Unset: cuts through the hip
   * joints, along the thighs.
   */
  hemY?: number;
  /**
   * Knee and ankle cuts from the two legs' joints averaged and mirrored, for a rig whose feet are
   * placed unevenly (curled shoes).
   */
  symmetricLegs?: boolean;
  /** Joints that get a ball; the ball rides that joint. */
  balls: string[];
  /** Ball radius: median distance from the joint of that part's vertices within this distance. */
  ballProbe: number;
}

export type Rgb = [number, number, number];

export interface RigInput {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  /** 4 joint indices per vertex. */
  joints: ArrayLike<number>;
  /** 4 weights per vertex. */
  weights: ArrayLike<number>;
  indices: ArrayLike<number>;
  jointNames: string[];
  /** Bind-pose joint positions (inverse of each inverse bind matrix). */
  jointPositions: Vector3[];
  /** Base-colour lookup at a UV, for picking the colour of balls and caps. */
  sampleColor?: (u: number, v: number) => Rgb;
}

export interface RigStats {
  components: number;
  parts: { joint: string; triangles: number }[];
  cutTriangles: number;
  oneSidedCuts: number;
  threePartTriangles: number;
  twoPartWithoutPlane: number;
  /** Islands of the body moved back to the part around them, and their vertices. */
  islands: number;
  islandVertices: number;
  shoulderCutOffset: number[];
  /** Cut loops closed by a cap, the triangles they took, and cut edges left open (no loop). */
  caps: number;
  capTriangles: number;
  openCutEdges: number;
  balls: { joint: string; radius: number; uv: [number, number] }[];
  ballTriangles: number;
  triangles: number;
}

export interface RigOutput {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  /** One joint per vertex (the part). */
  joint: Uint16Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
  stats: RigStats;
}

/**
 * A cut between two parts: a signed distance, positive on the child's side. Most cuts are planes;
 * an arm with an `armRadius` and a neck with a `collar` are bounded by a plane, a cylinder and a
 * height together (their intersection or union, as min and max of the distances). Clipping
 * interpolates the distance along each edge, so those seams are cut exactly too (T-057), not
 * rounded to whole triangles (the sawtooth shards ADR 0009 left on Santa's and Pip's shoulders).
 */
interface Cut {
  d: (p: Vector3) => number;
}

const BALL_SEGMENTS = { around: 12, down: 8 };
/** Largest gap (metres) a cap bridges in a cut loop, where an unclipped three-part triangle sits. */
const CAP_GAP = 0.04;
/**
 * An open cut chain is closed with a chord when the chord is shorter than this share of the chain
 * (a semicircle is 0.64): a shoulder loop the arm-radius limit leaves open underneath still caps.
 */
const CAP_CHORD = 0.7;
const DOWN = new Vector3(0, -1, 0);

function dominantJoints(joints: ArrayLike<number>, weights: ArrayLike<number>, n: number) {
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0;
    let bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = weights[i * 4 + k] ?? 0;
      if (w > bw) {
        bw = w;
        best = joints[i * 4 + k] ?? 0;
      }
    }
    out[i] = best;
  }
  return out;
}

/** Ids shared by vertices at the same position to 0.1 mm (UV seams split indices, not the surface). */
export function weldIds(positions: ArrayLike<number>): Int32Array {
  const n = positions.length / 3;
  const key = new Map<string, number>();
  const vid = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(positions[i * 3]! * 1e4)},${Math.round(positions[i * 3 + 1]! * 1e4)},${Math.round(positions[i * 3 + 2]! * 1e4)}`;
    let id = key.get(k);
    if (id === undefined) {
      id = key.size;
      key.set(k, id);
    }
    vid[i] = id;
  }
  return vid;
}

function unionFind(n: number) {
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]!]!;
      a = parent[a]!;
    }
    return a;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    // The lower root wins, so labels do not depend on the order of unions.
    if (ra < rb) parent[rb] = ra;
    else if (rb < ra) parent[ra] = rb;
  };
  return { find, union };
}

/** Connected components over triangles, joining vertices that share a position (weldIds). */
export function components(positions: Float32Array, indices: ArrayLike<number>) {
  const n = positions.length / 3;
  const vid = weldIds(positions);
  let unique = 0;
  for (let i = 0; i < n; i++) unique = Math.max(unique, vid[i]! + 1);
  const { find, union } = unionFind(unique);
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = vid[indices[t]!]!;
    union(a, vid[indices[t + 1]!]!);
    union(a, vid[indices[t + 2]!]!);
  }
  const compOfVertex = new Int32Array(n);
  const label = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const r = find(vid[i]!);
    let l = label.get(r);
    if (l === undefined) {
      l = label.size;
      label.set(r, l);
    }
    compOfVertex[i] = l;
  }
  return { count: label.size, compOfVertex };
}

/** A UV inside a part's own texture island, for a flat-coloured ball or cap. */
interface TexelCandidate {
  u: number;
  v: number;
  /** UV-space area of the triangle the candidate is the centroid of. */
  area: number;
}

/**
 * The candidate whose colour is closest to the candidates' average (the part's dominant colour, not
 * a stray stripe); ties go to the larger UV area, further from island edges. Without a texture, the
 * first candidate.
 */
export function pickTexel(
  cands: TexelCandidate[],
  sample?: (u: number, v: number) => Rgb,
): TexelCandidate {
  let pick = cands[0]!;
  if (!sample) return pick;
  const cols = cands.map((c) => sample(c.u, c.v));
  const avg = [0, 1, 2].map((k) => cols.reduce((s, c) => s + c[k]!, 0) / cols.length);
  const dist = (c: Rgb) => Math.hypot(c[0] - avg[0]!, c[1] - avg[1]!, c[2] - avg[2]!);
  let best = Infinity;
  cands.forEach((c, k) => {
    const s = dist(cols[k]!) - c.area * 1e-9;
    if (s < best) {
      best = s;
      pick = c;
    }
  });
  return pick;
}

/**
 * Triangulates a simple polygon by ear clipping, in the plane normal to `normal`. The polygon winds
 * counter-clockwise about `normal`; the triangles keep that winding. Returns index triples into
 * `poly`, or null when no ear is left (a self-intersecting loop).
 */
export function triangulatePolygon(poly: Vector3[], normal: Vector3): number[] | null {
  const n = poly.length;
  if (n < 3) return null;
  const t = Math.abs(normal.x) < 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const u = t.cross(normal).normalize();
  const v = normal.clone().cross(u).normalize();
  const pts = poly.map((p) => [p.dot(u), p.dot(v)] as const);
  const cross = (a: number, b: number, c: number) =>
    (pts[b]![0] - pts[a]![0]) * (pts[c]![1] - pts[a]![1]) -
    (pts[b]![1] - pts[a]![1]) * (pts[c]![0] - pts[a]![0]);
  const inside = (p: number, a: number, b: number, c: number) =>
    cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  const left = Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  let guard = 0;
  while (left.length > 3 && guard++ < n * n) {
    let clipped = false;
    for (let k = 0; k < left.length; k++) {
      const a = left[(k + left.length - 1) % left.length]!;
      const b = left[k]!;
      const c = left[(k + 1) % left.length]!;
      if (cross(a, b, c) <= 0) continue;
      if (left.some((p) => p !== a && p !== b && p !== c && inside(p, a, b, c))) continue;
      out.push(a, b, c);
      left.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) return null;
  }
  if (left.length === 3) out.push(left[0]!, left[1]!, left[2]!);
  // A loop that crosses itself can still yield ears; its triangles then cover more than its area.
  let shoelace = 0;
  for (let k = 0; k < n; k++) shoelace += cross(0, k, (k + 1) % n);
  let covered = 0;
  for (let t = 0; t < out.length; t += 3) {
    const a = cross(out[t]!, out[t + 1]!, out[t + 2]!);
    if (a <= 0) return null;
    covered += a;
  }
  return Math.abs(covered - shoelace) <= 1e-6 * Math.max(1e-12, Math.abs(shoelace)) + 1e-12
    ? out
    : null;
}

/**
 * Drops loop points on a straight run (a cut crossing a planar quad's diagonal adds one), so a cap
 * takes no more triangles than its outline needs.
 */
export function straighten(loop: Vector3[]): Vector3[] {
  const out = [...loop];
  const u = new Vector3();
  const w = new Vector3();
  for (let k = 0; k < out.length && out.length > 3;) {
    const a = out[(k + out.length - 1) % out.length]!;
    const b = out[k]!;
    const c = out[(k + 1) % out.length]!;
    u.subVectors(b, a);
    w.subVectors(c, b);
    if (u.clone().cross(w).length() <= 1e-3 * u.length() * w.length()) {
      out.splice(k, 1);
      if (k > 0) k--;
    } else k++;
  }
  return out;
}

/** Triangles fanning a loop of n points round an extra centre point (index n). */
function fan(n: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < n; k++) out.push(k, (k + 1) % n, n);
  return out;
}

/** Splits a humanoid into rigid parts. Pure: arrays in, arrays out. */
export function splitParts(input: RigInput, profile: SplitRigProfile): RigOutput {
  const { positions, normals, uvs, indices, jointNames, jointPositions } = input;
  const n = positions.length / 3;
  const byName = new Map(jointNames.map((name, i) => [name, i]));
  const jointIndex = (name: string): number => {
    const i = byName.get(name);
    if (i === undefined) throw new Error(`rig: joint "${name}" not in the skin`);
    return i;
  };
  const J = (name: string): Vector3 => jointPositions[jointIndex(name)]!.clone();
  const P = (i: number) =>
    new Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);

  const hips = jointIndex('Hips');
  const headJoint = jointIndex('Head');
  // A fused head rides the torso: the Head part is the Hips part.
  const head = profile.fuseHead ? hips : headJoint;
  const neckY = profile.neckY ?? J('neck').y;

  const dom = dominantJoints(input.joints, input.weights, n);
  const part = new Int32Array(n);
  const headDominant = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const name = jointNames[dom[i]!]!;
    const p = jointIndex(MESHY_PART_JOINT[name] ?? name);
    headDominant[i] = p === headJoint ? 1 : 0;
    part[i] = p === headJoint ? head : p;
  }

  const armJoints = new Set(
    ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'].map(jointIndex),
  );

  // Loose pieces ride one joint each.
  const comps = components(positions, indices);
  const C = comps.count;
  const size = new Int32Array(C);
  const boxMin = Array.from({ length: C }, () => [Infinity, Infinity, Infinity]);
  const boxMax = Array.from({ length: C }, () => [-Infinity, -Infinity, -Infinity]);
  const votes = Array.from({ length: C }, () => new Map<number, number>());
  for (let i = 0; i < n; i++) {
    const c = comps.compOfVertex[i]!;
    size[c]!++;
    for (let k = 0; k < 3; k++) {
      boxMin[c]![k] = Math.min(boxMin[c]![k]!, positions[i * 3 + k]!);
      boxMax[c]![k] = Math.max(boxMax[c]![k]!, positions[i * 3 + k]!);
    }
    votes[c]!.set(part[i]!, (votes[c]!.get(part[i]!) ?? 0) + 1);
  }
  let body = 0;
  for (let c = 1; c < C; c++) if (size[c]! > size[body]!) body = c;
  const compTarget = new Int32Array(C).fill(-1);
  for (let c = 0; c < C; c++) {
    if (c === body) continue;
    // Majority vote; ties go to the lower joint index so the result does not depend on Map order.
    let t = [...votes[c]!.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0];
    const min = boxMin[c]!;
    const max = boxMax[c]!;
    const inBox = profile.torsoBoxes.some(
      (b) => min[0]! >= b.x[0] && max[0]! <= b.x[1] && min[1]! >= b.y[0] && max[1]! <= b.y[1],
    );
    if (min[1]! > neckY) t = head;
    else if (inBox) t = hips;
    else if (max[1]! > profile.chestY && !armJoints.has(t)) t = hips;
    compTarget[c] = t;
  }

  // Torso silhouette under the arms: the shoulder cut sits where the sleeve clears it.
  const torsoHalf = { Left: 0, Right: 0 };
  for (let i = 0; i < n; i++) {
    if (comps.compOfVertex[i] !== body || armJoints.has(part[i]!)) continue;
    const x = positions[i * 3]!;
    const y = positions[i * 3 + 1]!;
    if (y < profile.torsoBand[0] || y > profile.torsoBand[1]) continue;
    if (x > 0) torsoHalf.Left = Math.max(torsoHalf.Left, x);
    else torsoHalf.Right = Math.max(torsoHalf.Right, -x);
  }

  // Every cut, keyed `${parent}|${child}`, positive on the child's side. planar() below and the
  // clipping both read this one table.
  const planes = new Map<string, Cut>();
  const plane = (p: Vector3, nrm: Vector3): Cut => {
    const at = p.clone();
    const n = nrm.clone().normalize();
    return { d: (q) => q.clone().sub(at).dot(n) };
  };
  const setCut = (parent: number, child: number, cut: Cut): Cut => {
    planes.set(`${parent}|${child}`, cut);
    return cut;
  };
  const setPlane = (parent: number, child: number, p: Vector3, nrm: Vector3): Cut =>
    setCut(parent, child, plane(p, nrm));
  const side = (p: Vector3, cut: Cut) => cut.d(p);

  const neckPlane = plane(new Vector3(0, neckY, 0), new Vector3(0, 1, 0));
  const { collar } = profile;
  const neck: Cut = collar
    ? {
        // Head: above the collar's top, or above the neck plane and inside the collar's radius
        // or in front of it.
        d: (q) =>
          Math.max(
            q.y - collar.top,
            Math.min(
              neckPlane.d(q),
              Math.max(
                collar.radius - Math.hypot(q.x - collar.centre[0], q.z - collar.centre[1]),
                q.z - collar.behindZ,
              ),
            ),
          ),
      }
    : neckPlane;
  if (!profile.fuseHead) setCut(hips, head, neck);
  const arms = (['Left', 'Right'] as const).map((sd) => {
    const a = J(`${sd}Arm`);
    const e = J(`${sd}ForeArm`);
    const w = J(`${sd}Hand`);
    const d = w.clone().sub(a).normalize();
    const s0 = (torsoHalf[sd] - Math.abs(a.x)) / Math.abs(d.x);
    const elbow = e.clone().sub(a).dot(d);
    const wrist = w.clone().sub(a).dot(d);
    if (!(s0 < elbow))
      throw new Error(`rig: ${sd} shoulder cut (${s0.toFixed(3)} m) past the elbow`);
    const arm = jointIndex(`${sd}Arm`);
    const fore = jointIndex(`${sd}ForeArm`);
    const hand = jointIndex(`${sd}Hand`);
    const at = (s: number) => a.clone().addScaledVector(d, s);
    const shoulderPlane = plane(at(s0), d);
    const { armRadius } = profile;
    // Arm: past the shoulder plane, above armMinY and (with armRadius) near the arm's line.
    const shoulder = setCut(hips, arm, {
      d: (q) =>
        Math.min(
          shoulderPlane.d(q),
          armRadius === undefined
            ? Infinity
            : Math.min(q.y - profile.armMinY, armRadius - q.clone().sub(a).cross(d).length()),
        ),
    });
    if (!profile.fuseHead) setPlane(head, arm, at(s0), d);
    return {
      a,
      d,
      s0,
      arm,
      fore,
      hand,
      shoulder,
      elbow: setPlane(arm, fore, at(elbow), d),
      wrist: setPlane(fore, hand, at(wrist), d),
    };
  });
  const legs = (['Left', 'Right'] as const).map((sd) => {
    const mirror = (v: Vector3) => new Vector3(-v.x, v.y, v.z);
    const both = (name: string) => {
      const own = J(`${sd}${name}`);
      if (!profile.symmetricLegs) return own;
      const other = J(`${sd === 'Left' ? 'Right' : 'Left'}${name}`);
      return own.clone().add(mirror(other)).multiplyScalar(0.5);
    };
    const h = J(`${sd}UpLeg`);
    const k = both('Leg');
    const f = both('Foot');
    const th = k.clone().sub(h).normalize();
    const sh = f.clone().sub(k).normalize();
    const up = jointIndex(`${sd}UpLeg`);
    const leg = jointIndex(`${sd}Leg`);
    const foot = jointIndex(`${sd}Foot`);
    const hip =
      profile.hemY === undefined
        ? setPlane(hips, up, h, th)
        : setPlane(hips, up, new Vector3(h.x, profile.hemY, h.z), DOWN);
    // Under a hem the thigh may be a sliver: the shin then meets the torso on the hem plane too.
    if (profile.hemY !== undefined) planes.set(`${hips}|${leg}`, hip);
    return {
      sign: Math.sign(h.x),
      up,
      leg,
      foot,
      hip,
      // Under a hem the knee and ankle cuts are level: the knee cut cannot cross the hem cut inside
      // the leg, and a boot is cut under its cuff rather than across its toe.
      knee: setPlane(up, leg, k, profile.hemY === undefined ? th.clone().add(sh) : DOWN),
      ankle: setPlane(leg, foot, f, profile.hemY === undefined ? sh : DOWN),
    };
  });
  const left = legs.find((l) => l.sign > 0)!;
  const right = legs.find((l) => l.sign < 0)!;
  setPlane(right.up, left.up, new Vector3(), new Vector3(1, 0, 0));

  function planar(p: Vector3, i: number): number {
    if (!headDominant[i] && p.y > profile.armMinY) {
      for (const A of arms) {
        if (side(p, A.shoulder) > 0)
          return side(p, A.elbow) < 0 ? A.arm : side(p, A.wrist) < 0 ? A.fore : A.hand;
      }
    }
    if (side(p, neck) > 0) return head;
    const L = p.x >= 0 ? left : right;
    if (side(p, L.hip) > 0) {
      if (side(p, L.ankle) > 0) return L.foot;
      if (side(p, L.knee) > 0) return L.leg;
      return L.up;
    }
    return hips;
  }
  for (let i = 0; i < n; i++) {
    const c = comps.compOfVertex[i]!;
    part[i] = c === body ? planar(P(i), i) : compTarget[c]!;
  }

  // Islands: a part's body vertices that do not connect to the rest of that part (a hood fold past
  // the shoulder plane) join the part they border most.
  const weld = weldIds(positions);
  let islands = 0;
  let islandVertices = 0;
  {
    const uf = unionFind(n);
    const first = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      if (comps.compOfVertex[i] !== body) continue;
      const k = `${weld[i]}:${part[i]}`;
      const f = first.get(k);
      if (f === undefined) first.set(k, i);
      else uf.union(f, i);
    }
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const tri = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      if (comps.compOfVertex[tri[0]!] !== body) continue;
      for (let k = 0; k < 3; k++) {
        const a = tri[k]!;
        const b = tri[(k + 1) % 3]!;
        if (part[a] === part[b]) uf.union(a, b);
      }
    }
    const islandSize = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      if (comps.compOfVertex[i] !== body) continue;
      const r = uf.find(i);
      islandSize.set(r, (islandSize.get(r) ?? 0) + 1);
    }
    // Largest island per part; ties go to the lower root.
    const main = new Map<number, number>();
    for (const [r, s] of islandSize) {
      const p = part[r]!;
      const m = main.get(p);
      if (m === undefined || s > islandSize.get(m)! || (s === islandSize.get(m)! && r < m))
        main.set(p, r);
    }
    const border = new Map<number, Map<number, number>>();
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const tri = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      if (comps.compOfVertex[tri[0]!] !== body) continue;
      for (let k = 0; k < 3; k++) {
        const a = tri[k]!;
        const b = tri[(k + 1) % 3]!;
        if (part[a] === part[b]) continue;
        for (const [x, y] of [
          [a, b],
          [b, a],
        ] as const) {
          const r = uf.find(x);
          if (main.get(part[x]!) === r) continue;
          let m = border.get(r);
          if (!m) border.set(r, (m = new Map()));
          m.set(part[y]!, (m.get(part[y]!) ?? 0) + 1);
        }
      }
    }
    const moveTo = new Map<number, number>();
    for (const [r, m] of border) {
      moveTo.set(r, [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0]);
      islands++;
    }
    for (let i = 0; i < n; i++) {
      if (comps.compOfVertex[i] !== body) continue;
      const to = moveTo.get(uf.find(i));
      if (to === undefined) continue;
      part[i] = to;
      islandVertices++;
    }
  }

  // Output, indexed: one vertex per (source vertex, part) and per (cut edge, part).
  const outP: number[] = [];
  const outN: number[] = [];
  const outUV: number[] = [];
  const outJ: number[] = [];
  const outIdx: number[] = [];
  /** Output vertices made by clipping, so lying exactly on a cut plane. */
  const onCut: boolean[] = [];
  const vertexIds = new Map<string, number>();
  const triCount = new Map<number, number>();
  type Rec = { i: number } | { a: number; b: number; t: number; plane: string };
  function emit(rec: Rec, joint: number): number {
    const key = 'i' in rec ? `${joint}:${rec.i}` : `${joint}:${rec.a}-${rec.b}@${rec.plane}`;
    const found = vertexIds.get(key);
    if (found !== undefined) return found;
    const id = outJ.length;
    vertexIds.set(key, id);
    outJ.push(joint);
    onCut.push(!('i' in rec));
    if ('i' in rec) {
      outP.push(positions[rec.i * 3]!, positions[rec.i * 3 + 1]!, positions[rec.i * 3 + 2]!);
      outN.push(normals[rec.i * 3]!, normals[rec.i * 3 + 1]!, normals[rec.i * 3 + 2]!);
      outUV.push(uvs[rec.i * 2]!, uvs[rec.i * 2 + 1]!);
    } else {
      const { a, b, t } = rec;
      const lerp = (arr: Float32Array, k: number, s: number) =>
        arr[a * s + k]! + (arr[b * s + k]! - arr[a * s + k]!) * t;
      outP.push(lerp(positions, 0, 3), lerp(positions, 1, 3), lerp(positions, 2, 3));
      const nn = new Vector3(lerp(normals, 0, 3), lerp(normals, 1, 3), lerp(normals, 2, 3));
      nn.normalize();
      outN.push(nn.x, nn.y, nn.z);
      outUV.push(lerp(uvs, 0, 2), lerp(uvs, 1, 2));
    }
    return id;
  }
  function put(joint: number, poly: Rec[]) {
    if (poly.length < 3) return;
    const ids = poly.map((r) => emit(r, joint));
    for (let k = 1; k + 1 < ids.length; k++) outIdx.push(ids[0]!, ids[k]!, ids[k + 1]!);
    triCount.set(joint, (triCount.get(joint) ?? 0) + ids.length - 2);
  }
  /** One-plane Sutherland–Hodgman: the part of the triangle with sign(d) == sgn. */
  function clip(tri: number[], d: number[], sgn: number, plane: string): Rec[] {
    const out: Rec[] = [];
    for (let k = 0; k < 3; k++) {
      const ia = tri[k]!;
      const ib = tri[(k + 1) % 3]!;
      const da = d[k]! * sgn;
      const db = d[(k + 1) % 3]! * sgn;
      if (da >= 0) out.push({ i: ia });
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        // Canonical endpoint order, so both triangles sharing the edge get the same vertex.
        const [a, b, ta, tb] = ia < ib ? [ia, ib, da, db] : [ib, ia, db, da];
        out.push({ a, b, t: ta / (ta - tb), plane });
      }
    }
    return out;
  }

  const stats: RigStats = {
    components: C,
    parts: [],
    cutTriangles: 0,
    oneSidedCuts: 0,
    threePartTriangles: 0,
    twoPartWithoutPlane: 0,
    islands,
    islandVertices,
    shoulderCutOffset: arms.map((A) => +A.s0.toFixed(3)),
    caps: 0,
    capTriangles: 0,
    openCutEdges: 0,
    balls: [],
    ballTriangles: 0,
    triangles: 0,
  };
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const tri = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const ps = tri.map((i) => part[i]!);
    const uniq = [...new Set(ps)];
    if (uniq.length === 2) {
      const [x, y] = uniq as [number, number];
      const fwd = planes.get(`${x}|${y}`);
      const back = planes.get(`${y}|${x}`);
      const pl = fwd ?? back;
      if (pl) {
        const child = fwd ? y : x;
        const parent = fwd ? x : y;
        const planeKey = fwd ? `${x}|${y}` : `${y}|${x}`;
        const d = tri.map((i) => side(P(i), pl));
        const c1 = clip(tri, d, 1, planeKey);
        const c2 = clip(tri, d, -1, planeKey);
        if (c1.length < 3 || c2.length < 3) stats.oneSidedCuts++;
        put(child, c1);
        put(parent, c2);
        stats.cutTriangles++;
        continue;
      }
      stats.twoPartWithoutPlane++;
    } else if (uniq.length === 3) stats.threePartTriangles++;
    put(
      ps[1] === ps[2] ? ps[1]! : ps[0]!,
      tri.map((i) => ({ i })),
    );
  }

  const outPos = (v: number) => new Vector3(outP[v * 3], outP[v * 3 + 1], outP[v * 3 + 2]);
  /** Centroid UVs of a part's triangles that pass `near`, as texel candidates. */
  function texelCandidates(joint: number, near: (a: number, b: number, c: number) => boolean) {
    const cands: TexelCandidate[] = [];
    for (let t = 0; t + 2 < outIdx.length; t += 3) {
      const [a, b, c] = [outIdx[t]!, outIdx[t + 1]!, outIdx[t + 2]!];
      if (outJ[a] !== joint || !near(a, b, c)) continue;
      const uv = (k: number) => new Vector3(outUV[k * 2], outUV[k * 2 + 1], 0);
      const e1 = uv(b).sub(uv(a));
      const e2 = uv(c).sub(uv(a));
      cands.push({
        u: (outUV[a * 2]! + outUV[b * 2]! + outUV[c * 2]!) / 3,
        v: (outUV[a * 2 + 1]! + outUV[b * 2 + 1]! + outUV[c * 2 + 1]!) / 3,
        area: Math.abs(e1.x * e2.y - e1.y * e2.x) / 2,
      });
    }
    return cands;
  }

  // Caps: every closed loop of cut edges a part has left open gets a flat polygon in its colour.
  {
    const surfaceTris = outIdx.length / 3;
    const pos = weldIds(outP);
    // Undirected edge use per part, by welded position.
    const uses = new Map<string, number>();
    const ekey = (j: number, a: number, b: number) =>
      pos[a]! < pos[b]! ? `${j}:${pos[a]}:${pos[b]}` : `${j}:${pos[b]}:${pos[a]}`;
    for (let t = 0; t < surfaceTris; t++) {
      const tri = [outIdx[t * 3]!, outIdx[t * 3 + 1]!, outIdx[t * 3 + 2]!];
      for (let k = 0; k < 3; k++) {
        const key = ekey(outJ[tri[0]!]!, tri[k]!, tri[(k + 1) % 3]!);
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    }
    // Open cut edges, directed as their triangle winds, chained from welded position to position.
    const from = new Map<string, [number, number][]>();
    const edges: [number, number][] = [];
    for (let t = 0; t < surfaceTris; t++) {
      const tri = [outIdx[t * 3]!, outIdx[t * 3 + 1]!, outIdx[t * 3 + 2]!];
      const j = outJ[tri[0]!]!;
      for (let k = 0; k < 3; k++) {
        const a = tri[k]!;
        const b = tri[(k + 1) % 3]!;
        if (!onCut[a] || !onCut[b] || pos[a] === pos[b] || uses.get(ekey(j, a, b)) !== 1) continue;
        const e: [number, number] = [a, b];
        edges.push(e);
        const k0 = `${j}:${pos[a]}`;
        const list = from.get(k0);
        if (list) list.push(e);
        else from.set(k0, [e]);
      }
    }
    // Walk the edges into chains of vertices (v0 → v1 → …), per part.
    const used = new Set<[number, number]>();
    const chains: { j: number; verts: number[]; closed: boolean }[] = [];
    for (const start of edges) {
      if (used.has(start)) continue;
      const j = outJ[start[0]]!;
      const verts = [start[0]];
      let e: [number, number] | undefined = start;
      let closed = false;
      while (e) {
        used.add(e);
        if (pos[e[1]] === pos[start[0]]) {
          closed = true;
          break;
        }
        verts.push(e[1]);
        e = from.get(`${j}:${pos[e[1]]}`)?.find((x) => !used.has(x));
      }
      chains.push({ j, verts, closed });
    }
    // A triangle touching three parts is not clipped, so it leaves a gap in a loop where three cuts
    // meet (the crotch). Bridge gaps up to CAP_GAP: join each open chain to the nearest chain of the
    // same part that starts where it ends, then close what comes back to its start.
    const open = chains.filter((c) => !c.closed);
    const gap = (a: number, b: number) => outPos(a).distanceTo(outPos(b));
    for (let merged = true; merged;) {
      merged = false;
      for (const c of open) {
        if (c.closed || c.verts.length === 0) continue;
        const end = c.verts[c.verts.length - 1]!;
        let best: (typeof open)[number] | undefined;
        let bestGap = CAP_GAP;
        for (const o of open) {
          if (o === c || o.closed || o.j !== c.j || o.verts.length === 0) continue;
          const g = gap(end, o.verts[0]!);
          if (g < bestGap) {
            bestGap = g;
            best = o;
          }
        }
        if (best && gap(end, c.verts[0]!) >= bestGap) {
          c.verts.push(...best.verts);
          best.verts = [];
          merged = true;
        }
      }
    }
    // A loop also breaks where a cut meets a boundary that is not a plane (the armpit, under the
    // arm-radius or arm-height limits). Close it with a straight chord when the chain already runs
    // most of the way round, so the cap still covers the opening.
    for (const c of open) {
      let arc = 0;
      for (let k = 1; k < c.verts.length; k++) arc += gap(c.verts[k - 1]!, c.verts[k]!);
      const chord = c.verts.length ? gap(c.verts[c.verts.length - 1]!, c.verts[0]!) : 0;
      if (c.verts.length >= 3 && (chord < CAP_GAP || chord < CAP_CHORD * arc)) c.closed = true;
      else stats.openCutEdges += Math.max(0, c.verts.length - 1);
    }
    for (const chain of chains) {
      if (!chain.closed || chain.verts.length < 3) continue;
      const { j } = chain;
      // The cap runs against the part's own edges, so it faces out of the part.
      const ring = [...chain.verts].reverse();
      const pts = straighten(ring.map(outPos));
      const normal = new Vector3();
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k]!;
        const b = pts[(k + 1) % pts.length]!;
        normal.x += (a.y - b.y) * (a.z + b.z);
        normal.y += (a.z - b.z) * (a.x + b.x);
        normal.z += (a.x - b.x) * (a.y + b.y);
      }
      if (normal.lengthSq() < 1e-14) continue;
      normal.normalize();
      // A loop that folds over itself in projection (a bridged gap) gets a fan from its centre.
      const tris = triangulatePolygon(pts, normal) ?? fan(pts.length);
      const ringPos = new Set(ring.map((v) => pos[v]));
      const touches = (a: number, b: number, c: number) =>
        ringPos.has(pos[a]) || ringPos.has(pos[b]) || ringPos.has(pos[c]);
      const pick = pickTexel(texelCandidates(j, touches), input.sampleColor);
      const base = outJ.length;
      const centre = pts.reduce((c, p) => c.add(p), new Vector3()).divideScalar(pts.length);
      for (const p of tris.length / 3 === pts.length ? [...pts, centre] : pts) {
        outP.push(p.x, p.y, p.z);
        outN.push(normal.x, normal.y, normal.z);
        outUV.push(pick.u, pick.v);
        outJ.push(j);
        onCut.push(false);
      }
      for (const k of tris) outIdx.push(base + k);
      triCount.set(j, (triCount.get(j) ?? 0) + tris.length / 3);
      stats.caps++;
      stats.capTriangles += tris.length / 3;
    }
  }

  // Balls: a UV sphere at the joint, coloured by one texel of the part's own sleeve.
  for (const name of profile.balls) {
    const bi = jointIndex(name);
    const jp = J(name);
    const ds: number[] = [];
    for (let v = 0; v < outJ.length; v++) {
      if (outJ[v] !== bi) continue;
      const dist = outPos(v).distanceTo(jp);
      if (dist < profile.ballProbe) ds.push(dist);
    }
    ds.sort((a, b) => a - b);
    const r = ds[Math.floor(ds.length * 0.5)];
    // Candidate texels: centroids of this part's triangles near the joint (inside a UV island).
    const cands = texelCandidates(bi, (a, b, c) => {
      const centre = outPos(a).add(outPos(b)).add(outPos(c)).divideScalar(3);
      return centre.distanceTo(jp) < profile.ballProbe;
    });
    if (r === undefined || cands.length === 0)
      throw new Error(`rig: no "${name}" surface for a ball`);
    const pick = pickTexel(cands, input.sampleColor);
    const base = outJ.length;
    const { around: W, down: H } = BALL_SEGMENTS;
    for (let iy = 0; iy <= H; iy++) {
      const theta = (iy / H) * Math.PI;
      for (let ix = 0; ix <= W; ix++) {
        const phi = (ix / W) * Math.PI * 2;
        const dir = new Vector3(
          -Math.cos(phi) * Math.sin(theta),
          Math.cos(theta),
          Math.sin(phi) * Math.sin(theta),
        );
        outP.push(jp.x + dir.x * r, jp.y + dir.y * r, jp.z + dir.z * r);
        outN.push(dir.x, dir.y, dir.z);
        outUV.push(pick.u, pick.v);
        outJ.push(bi);
      }
    }
    const g = (iy: number, ix: number) => base + iy * (W + 1) + ix;
    let ballTris = 0;
    for (let iy = 0; iy < H; iy++) {
      for (let ix = 0; ix < W; ix++) {
        const a = g(iy, ix + 1);
        const b = g(iy, ix);
        const c = g(iy + 1, ix);
        const d = g(iy + 1, ix + 1);
        if (iy !== 0) {
          outIdx.push(a, b, d);
          ballTris++;
        }
        if (iy !== H - 1) {
          outIdx.push(b, c, d);
          ballTris++;
        }
      }
    }
    triCount.set(bi, (triCount.get(bi) ?? 0) + ballTris);
    stats.ballTriangles += ballTris;
    stats.balls.push({ joint: name, radius: +r.toFixed(4), uv: [pick.u, pick.v] });
  }

  stats.parts = [...triCount.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([j, triangles]) => ({ joint: jointNames[j]!, triangles }));
  stats.triangles = outIdx.length / 3;
  return {
    positions: Float32Array.from(outP),
    normals: Float32Array.from(outN),
    uvs: Float32Array.from(outUV),
    joint: Uint16Array.from(outJ),
    indices: Uint32Array.from(outIdx),
    stats,
  };
}
export interface DecodedImage {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface SplitRigOptions {
  profile: SplitRigProfile;
  /** RGBA8 decoder for the base-colour image (balls take their colour from it). */
  decodeImage?: (bytes: Uint8Array) => Promise<DecodedImage>;
  onStats?: (stats: RigStats) => void;
}

/** Nearest-texel colour lookup in a decoded base-colour image (glTF UVs). */
export function nearestSampler(img: DecodedImage) {
  return (u: number, v: number): Rgb => {
    // glTF UV origin is the top-left of the image.
    const x = Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width)));
    const y = Math.min(img.height - 1, Math.max(0, Math.floor(v * img.height)));
    const o = (y * img.width + x) * 4;
    return [img.data[o]!, img.data[o + 1]!, img.data[o + 2]!];
  };
}

/**
 * gltf-transform step: replaces the one skinned primitive with the split-part mesh (100 % weights,
 * no tangents, no morph targets). Run before weld() and texture compression.
 */
export function splitPartsRig(options: SplitRigOptions): Transform {
  const fn: Transform = async (doc: Document) => {
    const root = doc.getRoot();
    const skinned = root.listNodes().filter((node) => node.getSkin() && node.getMesh());
    if (skinned.length !== 1)
      throw new Error(`rig: expected one skinned mesh, found ${skinned.length}`);
    const node = skinned[0]!;
    const skin = node.getSkin()!;
    const prims = node.getMesh()!.listPrimitives();
    if (prims.length !== 1) throw new Error(`rig: expected one primitive, found ${prims.length}`);
    const prim = prims[0]!;
    if (prim.getMode() !== Primitive.Mode.TRIANGLES) throw new Error('rig: expected triangles');
    const read = (semantic: string): Accessor => {
      const acc = prim.getAttribute(semantic);
      if (!acc) throw new Error(`rig: primitive has no ${semantic}`);
      return acc;
    };
    const floats = (acc: Accessor): Float32Array<ArrayBuffer> => {
      const size = acc.getElementSize();
      const out = new Float32Array(acc.getCount() * size);
      const el: number[] = [];
      for (let i = 0; i < acc.getCount(); i++) out.set(acc.getElement(i, el), i * size);
      return out;
    };
    const ibm = skin.getInverseBindMatrices()?.getArray();
    if (!ibm) throw new Error('rig: skin has no inverse bind matrices');
    const joints = skin.listJoints();
    const jointPositions = joints.map((_, j) =>
      new Vector3().setFromMatrixPosition(new Matrix4().fromArray(ibm, j * 16).invert()),
    );
    const indicesAcc = prim.getIndices();
    const count = read('POSITION').getCount();
    const indices = indicesAcc
      ? Array.from(indicesAcc.getArray()!)
      : Array.from({ length: count }, (_, i) => i);

    let sampleColor: RigInput['sampleColor'];
    const image = prim.getMaterial()?.getBaseColorTexture()?.getImage();
    if (image && options.decodeImage)
      sampleColor = nearestSampler(await options.decodeImage(image));

    const out = splitParts(
      {
        positions: floats(read('POSITION')),
        normals: floats(read('NORMAL')),
        uvs: floats(read('TEXCOORD_0')),
        joints: floats(read('JOINTS_0')),
        weights: floats(read('WEIGHTS_0')),
        indices,
        jointNames: joints.map((j) => j.getName()),
        jointPositions,
        sampleColor,
      },
      options.profile,
    );

    writeRigidSkin(doc, prim, out, joints.length);
    options.onStats?.(out.stats);
  };
  Object.defineProperty(fn, 'name', { value: 'splitPartsRig' });
  return fn;
}

/** Replaces a primitive's attributes with a rigid skinned mesh: every vertex 100 % on one joint. */
function writeRigidSkin(
  doc: Document,
  prim: Primitive,
  out: Pick<RigOutput, 'positions' | 'normals' | 'uvs' | 'joint' | 'indices'>,
  jointCount: number,
) {
  const buffer = doc.getRoot().listBuffers()[0];
  const make = (type: ReturnType<Accessor['getType']>, array: TypedArray) =>
    doc
      .createAccessor()
      .setType(type)
      .setArray(array)
      .setBuffer(buffer ?? null);
  const vcount = out.joint.length;
  const jointArr = jointCount <= 256 ? new Uint8Array(vcount * 4) : new Uint16Array(vcount * 4);
  const weightArr = new Float32Array(vcount * 4);
  for (let v = 0; v < vcount; v++) {
    jointArr[v * 4] = out.joint[v]!;
    weightArr[v * 4] = 1;
  }
  for (const semantic of prim.listSemantics()) prim.setAttribute(semantic, null);
  for (const target of prim.listTargets()) prim.removeTarget(target);
  prim
    .setAttribute('POSITION', make('VEC3', out.positions))
    .setAttribute('NORMAL', make('VEC3', out.normals))
    .setAttribute('TEXCOORD_0', make('VEC2', out.uvs))
    .setAttribute('JOINTS_0', make('VEC4', jointArr))
    .setAttribute('WEIGHTS_0', make('VEC4', weightArr))
    .setIndices(make('SCALAR', vcount < 65536 ? Uint16Array.from(out.indices) : out.indices));
}

/*
 * Piece rig (T-054): for an unrigged model that Meshy already built from separate closed pieces (the
 * reindeer: body, head, ears, antlers, two shells per leg, hooves, tail). There is no skeleton to
 * cut along, so the joints are placed by hand at hinge pivots (tools/assets/config.ts) and each
 * loose piece rides the one joint whose region holds it. No piece is cut, so nothing needs a cap:
 * the open ends Meshy left (leg tops, the head's base) sit inside the body or neck around the pivot.
 * Shipped like the split rig: one skinned mesh, every vertex 100 % on one joint.
 */

/** A box in metres in the shipped model; an unset axis is unbounded. */
export interface RegionBox {
  x?: [number, number];
  y?: [number, number];
  z?: [number, number];
}

export interface PieceJoint {
  name: string;
  /** The joint this part hangs from. Unset: the root. */
  parent?: string;
  /** Hinge pivot, metres in the shipped model (scaled, standing on y = 0, centred in x and z). */
  pivot: [number, number, number];
  /** A piece whose bounding-box centre lies in one of these boxes rides this joint. */
  regions: RegionBox[];
}

export interface PieceRigProfile {
  /** Uniform scale from the raw model to metres. */
  scale: number;
  /** The first joint is the root. */
  joints: PieceJoint[];
}

export interface PieceRigStats {
  components: number;
  /** Shipped bounding box, metres. */
  size: [number, number, number];
  parts: {
    joint: string;
    pivot: [number, number, number];
    pieces: number;
    triangles: number;
    /** Bounding box of the part's pieces, metres. */
    min: [number, number, number];
    max: [number, number, number];
  }[];
  triangles: number;
}

const inRange = (v: number, r?: [number, number]) => !r || (v >= r[0] && v <= r[1]);

/**
 * Scales the model to metres, stands it on y = 0 centred in x and z, and gives every loose piece
 * one joint by the profile's regions. Pure: arrays in, arrays out. Throws when a piece matches no
 * part, or more than one.
 */
export function pieceParts(
  input: { positions: Float32Array; indices: ArrayLike<number> },
  profile: PieceRigProfile,
): { positions: Float32Array<ArrayBuffer>; joint: Uint16Array<ArrayBuffer>; stats: PieceRigStats } {
  const { indices } = input;
  const n = input.positions.length / 3;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, input.positions[i * 3 + k]!);
      max[k] = Math.max(max[k]!, input.positions[i * 3 + k]!);
    }
  }
  const s = profile.scale;
  const offset = [-(min[0]! + max[0]!) / 2, -min[1]!, -(min[2]! + max[2]!) / 2];
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++)
      positions[i * 3 + k] = (input.positions[i * 3 + k]! + offset[k]!) * s;
  }
  const size = [0, 1, 2].map((k) => +((max[k]! - min[k]!) * s).toFixed(3)) as [
    number,
    number,
    number,
  ];

  const names = profile.joints.map((j) => j.name);
  for (const j of profile.joints.slice(1)) {
    if (!j.parent || !names.includes(j.parent))
      throw new Error(`rig: joint "${j.name}" needs a parent from ${names.join(', ')}`);
  }
  const comps = components(positions, indices);
  const C = comps.count;
  const cMin = Array.from({ length: C }, () => [Infinity, Infinity, Infinity]);
  const cMax = Array.from({ length: C }, () => [-Infinity, -Infinity, -Infinity]);
  for (let i = 0; i < n; i++) {
    const c = comps.compOfVertex[i]!;
    for (let k = 0; k < 3; k++) {
      cMin[c]![k] = Math.min(cMin[c]![k]!, positions[i * 3 + k]!);
      cMax[c]![k] = Math.max(cMax[c]![k]!, positions[i * 3 + k]!);
    }
  }
  const compJoint = new Int32Array(C);
  for (let c = 0; c < C; c++) {
    const centre = [0, 1, 2].map((k) => (cMin[c]![k]! + cMax[c]![k]!) / 2);
    const hits = profile.joints.flatMap((j, ji) =>
      j.regions.some(
        (r) => inRange(centre[0]!, r.x) && inRange(centre[1]!, r.y) && inRange(centre[2]!, r.z),
      )
        ? [ji]
        : [],
    );
    if (hits.length !== 1) {
      const at = centre.map((v) => v.toFixed(3)).join(', ');
      throw new Error(
        `rig: piece centred at (${at}) m matches ${hits.length === 0 ? 'no part' : hits.map((h) => names[h]).join(' and ')}`,
      );
    }
    compJoint[c] = hits[0]!;
  }

  const joint = new Uint16Array(n);
  for (let i = 0; i < n; i++) joint[i] = compJoint[comps.compOfVertex[i]!]!;
  const triangles = new Int32Array(names.length);
  for (let t = 0; t + 2 < indices.length; t += 3) triangles[joint[indices[t]!]!]!++;
  const parts = profile.joints.map((j, ji) => {
    const pMin = [Infinity, Infinity, Infinity];
    const pMax = [-Infinity, -Infinity, -Infinity];
    let pieces = 0;
    for (let c = 0; c < C; c++) {
      if (compJoint[c] !== ji) continue;
      pieces++;
      for (let k = 0; k < 3; k++) {
        pMin[k] = Math.min(pMin[k]!, cMin[c]![k]!);
        pMax[k] = Math.max(pMax[k]!, cMax[c]![k]!);
      }
    }
    const r3 = (v: number[]) => v.map((x) => +x.toFixed(3)) as [number, number, number];
    return {
      joint: j.name,
      pivot: j.pivot,
      pieces,
      triangles: triangles[ji]!,
      min: r3(pMin),
      max: r3(pMax),
    };
  });
  return {
    positions,
    joint,
    stats: { components: C, size, parts, triangles: Math.floor(indices.length / 3) },
  };
}

/**
 * gltf-transform step: turns one unrigged mesh into a rigid skinned mesh on hand-placed joints
 * (pieceParts). Bone nodes are axis-aligned at the pivots, so pose turns read in the model's own
 * axes. Run before weld() and texture compression.
 */
export function pieceRig(options: {
  profile: PieceRigProfile;
  onStats?: (stats: PieceRigStats) => void;
}): Transform {
  const fn: Transform = (doc: Document) => {
    const root = doc.getRoot();
    const nodes = root.listNodes().filter((node) => node.getMesh());
    if (nodes.length !== 1 || nodes[0]!.getSkin())
      throw new Error(`rig: expected one unskinned mesh, found ${nodes.length}`);
    const node = nodes[0]!;
    if (!new Matrix4().fromArray(node.getWorldMatrix()).equals(new Matrix4()))
      throw new Error('rig: the mesh node must have no transform');
    const prims = node.getMesh()!.listPrimitives();
    if (prims.length !== 1) throw new Error(`rig: expected one primitive, found ${prims.length}`);
    const prim = prims[0]!;
    if (prim.getMode() !== Primitive.Mode.TRIANGLES) throw new Error('rig: expected triangles');
    const attr = (semantic: string): Float32Array<ArrayBuffer> => {
      const acc = prim.getAttribute(semantic);
      if (!acc) throw new Error(`rig: primitive has no ${semantic}`);
      const size = acc.getElementSize();
      const out = new Float32Array(acc.getCount() * size);
      const el: number[] = [];
      for (let i = 0; i < acc.getCount(); i++) out.set(acc.getElement(i, el), i * size);
      return out;
    };
    const positions = attr('POSITION');
    const indicesAcc = prim.getIndices();
    const indices = indicesAcc
      ? Uint32Array.from(indicesAcc.getArray()!)
      : Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
    const out = pieceParts({ positions, indices }, options.profile);

    const { joints } = options.profile;
    const bones = joints.map((j) => doc.createNode(j.name));
    joints.forEach((j, ji) => {
      const parent = joints.findIndex((p) => p.name === j.parent);
      const from = parent < 0 ? [0, 0, 0] : joints[parent]!.pivot;
      bones[ji]!.setTranslation([0, 1, 2].map((k) => j.pivot[k]! - from[k]!) as typeof j.pivot);
      if (parent >= 0) bones[parent]!.addChild(bones[ji]!);
    });
    const scenes = root.listScenes().filter((sc) => sc.listChildren().includes(node));
    if (scenes.length === 0) throw new Error('rig: the mesh node is not at a scene root');
    for (const sc of scenes) sc.addChild(bones[0]!);
    const ibm = new Float32Array(joints.length * 16);
    joints.forEach((j, ji) =>
      new Matrix4().makeTranslation(-j.pivot[0], -j.pivot[1], -j.pivot[2]).toArray(ibm, ji * 16),
    );
    const skin = doc.createSkin().setSkeleton(bones[0]!);
    for (const b of bones) skin.addJoint(b);
    skin.setInverseBindMatrices(
      doc
        .createAccessor()
        .setType('MAT4')
        .setArray(ibm)
        .setBuffer(root.listBuffers()[0] ?? null),
    );
    node.setSkin(skin);
    writeRigidSkin(
      doc,
      prim,
      {
        positions: out.positions,
        normals: attr('NORMAL'),
        uvs: attr('TEXCOORD_0'),
        joint: out.joint,
        indices,
      },
      joints.length,
    );
    options.onStats?.(out.stats);
  };
  Object.defineProperty(fn, 'name', { value: 'pieceRig' });
  return fn;
}
