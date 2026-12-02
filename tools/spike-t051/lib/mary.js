// Throwaway T-051 spike: Mary rig variants (smooth skinned, A rigidify, B split parts),
// a stepped Meshy walk and a hand-written 4-pose walk. Runtime only (no gltf-transform).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { stepped, ANIM_FPS } from '@src/world/animClock';

// __ASSET_ROOT__ is defined in vite.config.mjs (Vite /@fs path to assets-src/meshy).
export const ASSET = __ASSET_ROOT__;
export { stepped, ANIM_FPS };

/** Every bone maps to the bone its rigid part hangs from. Shoulders join the torso (no clavicle on a toy). */
export const PART_BONE = {
  Hips: 'Hips',
  Spine02: 'Spine', Spine01: 'Spine', Spine: 'Spine', LeftShoulder: 'Spine', RightShoulder: 'Spine',
  neck: 'Head', Head: 'Head', head_end: 'Head', headfront: 'Head',
  LeftArm: 'LeftArm', LeftForeArm: 'LeftForeArm', LeftHand: 'LeftHand',
  RightArm: 'RightArm', RightForeArm: 'RightForeArm', RightHand: 'RightHand',
  LeftUpLeg: 'LeftUpLeg', LeftLeg: 'LeftLeg', LeftFoot: 'LeftFoot', LeftToeBase: 'LeftFoot',
  RightUpLeg: 'RightUpLeg', RightLeg: 'RightLeg', RightFoot: 'RightFoot', RightToeBase: 'RightFoot',
};
/** Bones whose clip tracks the rigid variants drop: their parts are fused into a parent part. */
const FROZEN = ['Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'RightShoulder', 'neck', 'LeftToeBase', 'RightToeBase'];

let cached;
export async function loadMary() {
  if (!cached) cached = new GLTFLoader().loadAsync(`${ASSET}/mary/mary-walk.glb`);
  return cached;
}

function findSkinned(root) {
  let s;
  root.traverse((o) => { if (o.isSkinnedMesh) s = o; });
  return s;
}

/** Walk clip without root drift: Hips keep their bob, lose forward travel. */
export function inPlaceClip(clip, { rigid = false } = {}) {
  const c = clip.clone();
  c.tracks = c.tracks.filter((t) => {
    const [node, prop] = t.name.split('.');
    if (prop === 'scale') return false;
    if (prop === 'position' && node !== 'Hips') return false;
    if (rigid && FROZEN.includes(node)) return false;
    return true;
  });
  const hp = c.tracks.find((t) => t.name === 'Hips.position');
  if (hp) {
    const v = hp.values;
    const x0 = v[0], z0 = v[2];
    for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
  return c;
}

// ---------- analysis ----------

export function dominantBones(geo) {
  const si = geo.getAttribute('skinIndex');
  const sw = geo.getAttribute('skinWeight');
  const n = si.count;
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w > bw) { bw = w; best = si.getComponent(i, k); }
    }
    out[i] = best;
  }
  return out;
}

/** Connected components over triangles, joining vertices that share a position (UV seams split indices). */
export function components(geo) {
  const pos = geo.getAttribute('position');
  const idx = geo.index;
  const n = pos.count;
  const key = new Map();
  const vid = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = key.get(k);
    if (id === undefined) { id = key.size; key.set(k, id); }
    vid[i] = id;
  }
  const parent = new Int32Array(key.size).map((_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const tris = idx.count / 3;
  for (let t = 0; t < tris; t++) {
    const a = find(vid[idx.getX(t * 3)]), b = find(vid[idx.getX(t * 3 + 1)]), c = find(vid[idx.getX(t * 3 + 2)]);
    parent[b] = a; parent[find(c)] = find(a);
  }
  const compOfVertex = new Int32Array(n);
  const label = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(vid[i]);
    let l = label.get(r);
    if (l === undefined) { l = label.size; label.set(r, l); }
    compOfVertex[i] = l;
  }
  return { count: label.size, compOfVertex, uniquePositions: key.size };
}

/** Bind-pose world position of each vertex, in metres. */
export function bindPositions(mesh) {
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position');
  const out = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix);
    // bindMatrix is the mesh's world matrix at bind (Armature scale 0.01 included).
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

export async function analyze() {
  const gltf = await loadMary();
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const mesh = findSkinned(root);
  const geo = mesh.geometry;
  const bones = mesh.skeleton.bones;
  const dom = dominantBones(geo);
  const comps = components(geo);
  const wp = bindPositions(mesh);
  const idx = geo.index;
  const per = [];
  for (let c = 0; c < comps.count; c++) per.push({ c, tris: 0, verts: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], bones: {} });
  for (let i = 0; i < geo.getAttribute('position').count; i++) {
    const p = per[comps.compOfVertex[i]];
    p.verts++;
    for (let k = 0; k < 3; k++) { p.min[k] = Math.min(p.min[k], wp[i * 3 + k]); p.max[k] = Math.max(p.max[k], wp[i * 3 + k]); }
    const b = bones[dom[i]].name;
    p.bones[b] = (p.bones[b] ?? 0) + 1;
  }
  for (let t = 0; t < idx.count / 3; t++) per[comps.compOfVertex[idx.getX(t * 3)]].tris++;
  per.sort((a, b) => b.tris - a.tris);
  const boneWorld = {};
  for (const b of bones) { const v = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); boneWorld[b.name] = v.toArray().map((x) => +x.toFixed(3)); }
  return {
    vertices: geo.getAttribute('position').count,
    uniquePositions: comps.uniquePositions,
    triangles: idx.count / 3,
    componentCount: comps.count,
    meshScale: mesh.getWorldScale(new THREE.Vector3()).toArray(),
    components: per.map((p) => ({
      tris: p.tris, verts: p.verts,
      min: p.min.map((x) => +x.toFixed(3)), max: p.max.map((x) => +x.toFixed(3)),
      bones: Object.entries(p.bones).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k}:${v}`).join(' '),
    })),
    boneWorld,
  };
}

// ---------- rigid assignment (shared by A and B) ----------

/**
 * Per-vertex part bone. Starts from the dominant bone mapped through PART_BONE, then fixes accessories.
 * Mary's mesh has 19 connected components: the body (head, hair, hoodie, trousers, shoes in one
 * welded shell) plus 18 loose pieces (two hands, glasses rims/bridge, bag body, flap and tools, strap
 * front and back, two drawstrings, two pocket items on the right thigh). Rules:
 * - every loose piece moves with ONE bone: its majority part bone, except
 *   - pieces inside the bag box (left hip, x 0.05..0.40 m, y 0.42..0.85 m) → torso (bag, its tools);
 *   - pieces reaching the chest (top above 0.85 m, below the head) and not on an arm → torso (strap,
 *     drawstrings);
 * - on the welded body, anything above the neck joint that is not on an arm → Head (hair side-locks
 *   and bun weighted to the shoulders or spine).
 */
export function partAssignment(mesh, { accessoryFix = true, cut = 'planar' } = {}) {
  const geo = mesh.geometry;
  const bones = mesh.skeleton.bones;
  const byName = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const dom = dominantBones(geo);
  const n = dom.length;
  const part = new Int32Array(n);
  for (let i = 0; i < n; i++) part[i] = byName[PART_BONE[bones[dom[i]].name]];
  const stats = { looseToTorso: 0, looseToHead: 0, looseOther: [], regionHead: 0 };
  if (!accessoryFix) return { part, stats, planes: {}, wp: bindPositions(mesh) };
  const comps = components(geo);
  const wp = bindPositions(mesh);
  const C = comps.count;
  const size = new Int32Array(C);
  const box = Array.from({ length: C }, () => ({ min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }));
  const votes = Array.from({ length: C }, () => new Map());
  for (let i = 0; i < n; i++) {
    const c = comps.compOfVertex[i];
    size[c]++;
    for (let k = 0; k < 3; k++) { box[c].min[k] = Math.min(box[c].min[k], wp[i * 3 + k]); box[c].max[k] = Math.max(box[c].max[k], wp[i * 3 + k]); }
    votes[c].set(part[i], (votes[c].get(part[i]) ?? 0) + 1);
  }
  let body = 0;
  for (let c = 1; c < C; c++) if (size[c] > size[body]) body = c;
  const neckY = new THREE.Vector3().setFromMatrixPosition(bones[byName.neck].matrixWorld).y;
  const armBones = new Set(['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'].map((b) => byName[b]));
  const core = cut === 'planar' ? byName.Hips : byName.Spine;
  const compTarget = new Int32Array(C).fill(-1);
  for (let c = 0; c < C; c++) {
    if (c === body) continue;
    let t = [...votes[c].entries()].sort((a, b) => b[1] - a[1])[0][0];
    const { min, max } = box[c];
    const inBag = min[0] >= 0.05 && max[0] <= 0.4 && min[1] >= 0.42 && max[1] <= 0.85;
    if (min[1] > neckY) t = byName.Head;
    else if (inBag) t = core;
    else if (max[1] > 0.85 && !armBones.has(t)) t = core;
    else if (t === byName.Spine || t === byName.Hips) t = core;
    compTarget[c] = t;
    if (t === core) stats.looseToTorso++;
    else if (t === byName.Head) stats.looseToHead++;
    else stats.looseOther.push(bones[t].name);
  }
  const J = (name) => new THREE.Vector3().setFromMatrixPosition(bones[byName[name]].matrixWorld);
  const P = new THREE.Vector3();
  const legBones = new Set(['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'].map((b) => byName[b]));
  // Torso silhouette under the arms (body vertices 0.70..0.86 m high, not weighted to an arm): the
  // shoulder cut sits where the sleeve clears it, so the arm is a pure half-space beyond that plane.
  const torsoHalf = { Left: 0, Right: 0 };
  for (let i = 0; i < n; i++) {
    if (comps.compOfVertex[i] !== body || armBones.has(part[i])) continue;
    const y = wp[i * 3 + 1], x = wp[i * 3];
    if (y < 0.7 || y > 0.86) continue;
    if (x > 0) torsoHalf.Left = Math.max(torsoHalf.Left, x); else torsoHalf.Right = Math.max(torsoHalf.Right, -x);
  }
  stats.torsoHalfWidth = torsoHalf;
  const arms = ['Left', 'Right'].map((sd) => {
    const a = J(`${sd}Arm`), e = J(`${sd}ForeArm`), w = J(`${sd}Hand`);
    const d = w.clone().sub(a).normalize();
    const s0 = (torsoHalf[sd] - Math.abs(a.x)) / Math.abs(d.x);
    return { sd, a, d, s0, elbow: e.clone().sub(a).dot(d), wrist: w.clone().sub(a).dot(d) };
  });
  stats.shoulderCutOffset = arms.map((A) => +A.s0.toFixed(3));
  const legs = ['Left', 'Right'].map((sd) => {
    const h = J(`${sd}UpLeg`), k = J(`${sd}Leg`), f = J(`${sd}Foot`);
    const th = k.clone().sub(h).normalize(), sh = f.clone().sub(k).normalize();
    return { sd, h, k, f, th, kn: th.clone().add(sh).normalize(), sh, sign: Math.sign(h.x) };
  });
  /**
   * Planar cuts: a toy's parts meet on flat cuts through the joints, not along weight-paint borders.
   * planes[`${parent}|${child}`] = { p, n } with n pointing into the child part; B clips across them.
   */
  const planes = {};
  const key = (x, y) => `${byName[x]}|${byName[y]}`;
  planes[key('Hips', 'Head')] = { p: new THREE.Vector3(0, neckY, 0), n: new THREE.Vector3(0, 1, 0) };
  for (const A of arms) {
    planes[key('Hips', `${A.sd}Arm`)] = { p: A.a.clone().addScaledVector(A.d, A.s0), n: A.d.clone() };
    planes[key('Head', `${A.sd}Arm`)] = { p: A.a.clone().addScaledVector(A.d, A.s0), n: A.d.clone() };
    planes[key(`${A.sd}Arm`, `${A.sd}ForeArm`)] = { p: A.a.clone().addScaledVector(A.d, A.elbow), n: A.d.clone() };
    planes[key(`${A.sd}ForeArm`, `${A.sd}Hand`)] = { p: A.a.clone().addScaledVector(A.d, A.wrist), n: A.d.clone() };
  }
  for (const L of legs) {
    planes[key('Hips', `${L.sd}UpLeg`)] = { p: L.h.clone(), n: L.th.clone() };
    planes[key(`${L.sd}UpLeg`, `${L.sd}Leg`)] = { p: L.k.clone(), n: L.kn.clone() };
    planes[key(`${L.sd}Leg`, `${L.sd}Foot`)] = { p: L.f.clone(), n: L.sh.clone() };
  }
  planes[key('RightUpLeg', 'LeftUpLeg')] = { p: new THREE.Vector3(), n: new THREE.Vector3(1, 0, 0) };
  const side = (pl) => P.clone().sub(pl.p).dot(pl.n);
  function planar(i, cur) {
    P.set(wp[i * 3], wp[i * 3 + 1], wp[i * 3 + 2]);
    if (cur !== byName.Head && P.y > 0.8) for (const A of arms) {
      const s = P.clone().sub(A.a).dot(A.d);
      if (s > A.s0) return byName[s < A.elbow ? `${A.sd}Arm` : s < A.wrist ? `${A.sd}ForeArm` : `${A.sd}Hand`];
    }
    if (P.y > neckY) return byName.Head;
    const L = P.x >= 0 ? legs.find((l) => l.sign > 0) : legs.find((l) => l.sign < 0);
    if (side({ p: L.h, n: L.th }) > 0) {
      if (side({ p: L.f, n: L.sh }) > 0) return byName[`${L.sd}Foot`];
      if (side({ p: L.k, n: L.kn }) > 0) return byName[`${L.sd}Leg`];
      return byName[`${L.sd}UpLeg`];
    }
    return byName.Hips;
  }
  for (let i = 0; i < n; i++) {
    const c = comps.compOfVertex[i];
    if (c !== body) { part[i] = compTarget[c]; continue; }
    if (cut === 'planar') { part[i] = planar(i, part[i]); continue; }
    if (wp[i * 3 + 1] > neckY && !armBones.has(part[i]) && part[i] !== byName.Head) { stats.regionHead++; part[i] = byName.Head; }
  }
  stats.components = C;
  return { part, stats, planes, wp };
}

// ---------- A: rigidify ----------

export function makeRigidified(gltf, opts) {
  const root = SkeletonUtils.clone(gltf.scene);
  root.updateMatrixWorld(true);
  const mesh = findSkinned(root);
  const { part, stats } = partAssignment(mesh, opts);
  const geo = mesh.geometry.clone();
  const n = part.length;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = part[i]; sw[i * 4] = 1; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  mesh.geometry = geo;
  return { root, stats, mesh };
}

// ---------- B: split parts ----------

/** Texture colour near a joint, for the ball-joint spheres. */
function sampler(material) {
  const img = material.map?.image;
  if (!img) return () => new THREE.Color('#888');
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 256, 256);
  const d = g.getImageData(0, 0, 256, 256).data;
  return (u, v) => {
    const x = Math.min(255, Math.max(0, Math.floor(u * 256)));
    const y = Math.min(255, Math.max(0, Math.floor(v * 256))); // glTF UV origin is top-left (flipY false)
    const o = (y * 256 + x) * 4;
    return [d[o], d[o + 1], d[o + 2]];
  };
}

export const JOINT_BALLS = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'];

export function makeSplit(gltf, { spheres = false, sphereScale = 1, ...opts } = {}) {
  const root = SkeletonUtils.clone(gltf.scene);
  root.updateMatrixWorld(true);
  const mesh = findSkinned(root);
  const { part, stats, planes, wp: WP } = partAssignment(mesh, opts);
  const geo = mesh.geometry;
  const bones = mesh.skeleton.bones;
  const inv = mesh.skeleton.boneInverses;
  const idx = geo.index;
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), uv = geo.getAttribute('uv');
  const vert = (i) => ({
    p: new THREE.Vector3().fromBufferAttribute(pos, i), n: new THREE.Vector3().fromBufferAttribute(nor, i),
    u: new THREE.Vector2(uv.getX(i), uv.getY(i)), w: new THREE.Vector3(WP[i * 3], WP[i * 3 + 1], WP[i * 3 + 2]),
  });
  const lerpV = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), u: a.u.clone().lerp(b.u, t), w: a.w.clone().lerp(b.w, t) });
  /** One-plane Sutherland–Hodgman: the part of polygon `poly` with sign(d) == sgn. */
  function clip(poly, pl, sgn) {
    const d = poly.map((v) => v.w.clone().sub(pl.p).dot(pl.n) * sgn);
    const out = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length], da = d[k], db = d[(k + 1) % poly.length];
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) out.push(lerpV(a, b, da / (da - db)));
    }
    return out;
  }
  // Triangles → parts. A triangle across a known joint plane is cut exactly on it; others go by majority.
  const soup = new Map();
  const put = (b, poly) => {
    if (poly.length < 3) return;
    if (!soup.has(b)) soup.set(b, []);
    for (let k = 1; k + 1 < poly.length; k++) soup.get(b).push(poly[0], poly[k], poly[k + 1]);
  };
  let cutTris = 0;
  for (let t = 0; t < idx.count / 3; t++) {
    const ii = [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)];
    const ps = ii.map((i) => part[i]);
    const tri = ii.map(vert);
    const uniq = [...new Set(ps)];
    if (uniq.length === 2) {
      const [x, y] = uniq;
      const fwd = planes[`${x}|${y}`], back = planes[`${y}|${x}`];
      const pl = fwd ?? back;
      if (pl) {
        const child = fwd ? y : x, parent = fwd ? x : y;
        const c1 = clip(tri, pl, 1), c2 = clip(tri, pl, -1);
        if (c1.length < 3 || c2.length < 3) stats.cutOneSided = (stats.cutOneSided ?? 0) + 1;
        put(child, c1);
        put(parent, c2);
        cutTris++;
        continue;
      }
    }
    if (uniq.length === 3) stats.threePart = (stats.threePart ?? 0) + 1;
    else if (uniq.length === 2) stats.twoPartNoPlane = (stats.twoPartNoPlane ?? 0) + 1;
    put(ps[1] === ps[2] ? ps[1] : ps[0], tri);
  }
  stats.cutTriangles = cutTris;
  const material = mesh.material.clone();
  const parts = [];
  for (const [b, verts] of soup) {
    // Bind-space → bone-space: boneInverse * bindMatrix (the 0.01 Armature scale cancels out here).
    const m = new THREE.Matrix4().multiplyMatrices(inv[b], mesh.bindMatrix);
    const nmat = new THREE.Matrix3().getNormalMatrix(m);
    const P = new Float32Array(verts.length * 3), N = new Float32Array(verts.length * 3), U = new Float32Array(verts.length * 2);
    verts.forEach((vx, k) => {
      const q = vx.p.clone().applyMatrix4(m); P.set([q.x, q.y, q.z], k * 3);
      const nn = vx.n.clone().applyMatrix3(nmat).normalize(); N.set([nn.x, nn.y, nn.z], k * 3);
      U.set([vx.u.x, vx.u.y], k * 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    const pm = new THREE.Mesh(g, material);
    pm.name = `part:${bones[b].name}`;
    pm.castShadow = true;
    bones[b].add(pm);
    parts.push({ bone: bones[b].name, tris: verts.length / 3 });
  }
  if (spheres) {
    const sample = sampler(mesh.material);
    const wp = bindPositions(mesh);
    for (const name of Array.isArray(spheres) ? spheres : JOINT_BALLS) {
      const bone = bones.find((x) => x.name === name);
      const bi = bones.indexOf(bone);
      const jp = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
      // Radius from the nearby limb surface: median distance of this part's vertices within 6 cm of the joint.
      const ds = [], cols = [];
      for (let i = 0; i < part.length; i++) {
        if (part[i] !== bi) continue;
        const d = Math.hypot(wp[i * 3] - jp.x, wp[i * 3 + 1] - jp.y, wp[i * 3 + 2] - jp.z);
        if (d < 0.08) { ds.push(d); cols.push(sample(uv.getX(i), uv.getY(i))); }
      }
      ds.sort((a, b) => a - b);
      const r = (ds[Math.floor(ds.length * 0.5)] ?? 0.04) * sphereScale;
      const avg = cols.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]).map((x) => x / Math.max(1, cols.length) / 255);
      const col = new THREE.Color().setRGB(avg[0], avg[1], avg[2], THREE.SRGBColorSpace);
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 1 }));
      // Bone space has the 100× (cm) scale baked in; divide the world radius by the bone's world scale.
      const ws = bone.getWorldScale(new THREE.Vector3()).x;
      s.scale.setScalar(r / ws);
      s.name = `ball:${name}`;
      s.castShadow = true;
      bone.add(s);
      parts.push({ ball: name, r: +r.toFixed(3) });
    }
  }
  mesh.visible = false;
  // Keep the skeleton updating; drop skinning from the draw list.
  mesh.parent.remove(mesh);
  return { root, stats, parts, bones };
}

export function makeSmooth(gltf) {
  return { root: SkeletonUtils.clone(gltf.scene) };
}

// ---------- hand-written 4-pose walk (data) ----------

/**
 * Poses as plain data: per bone, a list of [axis, degrees] in the character's bind-time frame
 * (x = side/pitch axis: positive swings a limb forward; z = forward/roll axis; y = up/yaw), applied
 * on top of the T-pose. ARMS_DOWN is added under every pose. hipsY is a bob in metres.
 */
const ARMS_DOWN = { LeftArm: [['z', -72]], RightArm: [['z', 72]], LeftForeArm: [['y', -15]], RightForeArm: [['y', 15]] };
export const HAND_WALK = [
  { name: 'contact-L', hipsY: -0.02, Hips: [['y', 6]], Spine: [['y', -8]],
    LeftUpLeg: [['x', 26]], LeftLeg: [['x', -4]], LeftFoot: [['x', 12]],
    RightUpLeg: [['x', -22]], RightLeg: [['x', -16]], RightFoot: [['x', -12]],
    LeftArm: [['x', -28]], RightArm: [['x', 30]] },
  { name: 'passing-L', hipsY: 0.025, Hips: [['y', 0]], Spine: [['y', 0]],
    LeftUpLeg: [['x', -4]], LeftLeg: [['x', 0]], LeftFoot: [['x', 0]],
    RightUpLeg: [['x', 18]], RightLeg: [['x', -38]], RightFoot: [['x', 6]],
    LeftArm: [['x', -6]], RightArm: [['x', 6]] },
  { name: 'contact-R', hipsY: -0.02, Hips: [['y', -6]], Spine: [['y', 8]],
    RightUpLeg: [['x', 26]], RightLeg: [['x', -4]], RightFoot: [['x', 12]],
    LeftUpLeg: [['x', -22]], LeftLeg: [['x', -16]], LeftFoot: [['x', -12]],
    RightArm: [['x', -28]], LeftArm: [['x', 30]] },
  { name: 'passing-R', hipsY: 0.025, Hips: [['y', 0]], Spine: [['y', 0]],
    RightUpLeg: [['x', -4]], RightLeg: [['x', 0]], RightFoot: [['x', 0]],
    LeftUpLeg: [['x', 18]], LeftLeg: [['x', -38]], LeftFoot: [['x', 6]],
    RightArm: [['x', -6]], LeftArm: [['x', 6]] },
];
/** Stepped frames each pose is held on the 12 FPS clock: 3 frames = 250 ms per pose, 1 s per cycle. */
export const HAND_HOLD_FRAMES = 3;

const AX = { x: new THREE.Vector3(-1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** Captures bind pose so hand poses can be applied as deltas. Character faces +z, left is +x. */
export function handWalkDriver(root) {
  root.updateMatrixWorld(true);
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const bind = {};
  for (const [name, b] of Object.entries(bones)) {
    const wq = b.getWorldQuaternion(new THREE.Quaternion());
    bind[name] = { q: b.quaternion.clone(), p: b.position.clone(), wqInv: wq.clone().invert() };
  }
  const hipsWorldScale = bones.Hips.parent.getWorldScale(new THREE.Vector3()).y;
  const q = new THREE.Quaternion(), ax = new THREE.Vector3();
  function reset() {
    for (const [name, b] of Object.entries(bones)) { b.quaternion.copy(bind[name].q); b.position.copy(bind[name].p); }
  }
  function apply(pose) {
    reset();
    const merged = {};
    for (const [k, v] of Object.entries(ARMS_DOWN)) merged[k] = [...v];
    for (const [k, v] of Object.entries(pose)) if (Array.isArray(v)) merged[k] = [...(merged[k] ?? []), ...v];
    for (const [name, rots] of Object.entries(merged)) {
      const b = bones[name];
      if (!b) continue;
      // Multiplying pitch (x) first means it acts last in world terms: lower the arm, then swing it.
      const ordered = [...rots.filter((r) => r[0] === 'x'), ...rots.filter((r) => r[0] !== 'x')];
      for (const [a, deg] of ordered) {
        ax.copy(AX[a]).applyQuaternion(bind[name].wqInv);
        // World-frame rotation expressed in the bone's bind-local frame, premultiplied in world terms.
        q.setFromAxisAngle(ax, THREE.MathUtils.degToRad(deg));
        b.quaternion.multiply(q);
      }
    }
    bones.Hips.position.y = bind.Hips.p.y + (pose.hipsY ?? 0) / hipsWorldScale;
  }
  return { apply, reset, bones };
}

/** Pose index for stepped time t: abrupt changes, each pose held HAND_HOLD_FRAMES frames. */
export function handPoseAt(t) {
  const frame = Math.round(stepped(t) * ANIM_FPS);
  return HAND_WALK[Math.floor(frame / HAND_HOLD_FRAMES) % HAND_WALK.length];
}

// ---------- retarget the Meshy walk onto the rigid skeleton ----------

/** Part bones in parent-first order: the only bones a rigid clip animates. */
const RIGID_ANIMATED = ['Hips', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

/**
 * Bakes the clip so every part bone keeps its original world orientation while the fused bones
 * (spine chain, shoulders, neck, toes) stay at bind. Without this, freezing the shoulders leaves
 * the arms half-raised, because Meshy's walk lowers them partly through the shoulder bones.
 */
export function rigidClip(gltf) {
  const full = inPlaceClip(gltf.animations[0]);
  const ref = SkeletonUtils.clone(gltf.scene);
  const rig = SkeletonUtils.clone(gltf.scene);
  const bonesOf = (r) => { const m = {}; r.traverse((o) => { if (o.isBone) m[o.name] = o; }); return m; };
  const R = bonesOf(ref), G = bonesOf(rig);
  const mixer = new THREE.AnimationMixer(ref);
  mixer.clipAction(full).play();
  const times = full.tracks.find((t) => t.name === 'Hips.quaternion').times;
  const vals = Object.fromEntries(RIGID_ANIMATED.map((n) => [n, []]));
  const hipsPos = [];
  const wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  for (const t of times) {
    mixer.setTime(t);
    ref.updateMatrixWorld(true);
    G.Hips.position.copy(R.Hips.position);
    for (const n of RIGID_ANIMATED) {
      const b = G[n];
      R[n].getWorldQuaternion(wq);
      b.parent.updateWorldMatrix(true, false);
      b.parent.getWorldQuaternion(pq);
      b.quaternion.copy(pq.invert().multiply(wq));
      b.updateMatrixWorld(true);
      vals[n].push(...b.quaternion.toArray());
    }
    hipsPos.push(...R.Hips.position.toArray());
  }
  const tracks = RIGID_ANIMATED.map((n) => new THREE.QuaternionKeyframeTrack(`${n}.quaternion`, times, vals[n]));
  tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, hipsPos));
  return new THREE.AnimationClip('rigid-walk', full.duration, tracks);
}
