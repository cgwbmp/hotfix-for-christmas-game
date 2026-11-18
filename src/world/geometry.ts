/** Pure 2D collision on the ground plane (x, z). No physics engine (ADR 0001). */

export interface Vec2 {
  x: number;
  z: number;
}

/** Oriented box: centre, half extents, rotation around +y in radians. */
export interface Box {
  x: number;
  z: number;
  hw: number;
  hd: number;
  rot?: number;
}

/** Clearing boundary: an axis-aligned ellipse centred at the origin. */
export interface Ellipse {
  rx: number;
  rz: number;
}

/** Pushes a circle out of a box. Returns the corrected centre, or null if not touching. */
export function resolveCircleBox(p: Vec2, r: number, b: Box): Vec2 | null {
  const rot = b.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  // To box space (three.js rotation around +y maps local (x,z) to world (x c + z s, −x s + z c)).
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const cx = Math.max(-b.hw, Math.min(b.hw, lx));
  const cz = Math.max(-b.hd, Math.min(b.hd, lz));
  let nx = lx - cx;
  let nz = lz - cz;
  const dist = Math.hypot(nx, nz);
  let outX: number;
  let outZ: number;
  if (dist > 1e-9) {
    if (dist >= r) return null;
    outX = cx + (nx / dist) * r;
    outZ = cz + (nz / dist) * r;
  } else {
    // Centre inside the box: leave by the nearest face.
    const px = b.hw - Math.abs(lx);
    const pz = b.hd - Math.abs(lz);
    if (px < pz) {
      nx = Math.sign(lx) || 1;
      outX = nx * (b.hw + r);
      outZ = lz;
    } else {
      nz = Math.sign(lz) || 1;
      outX = lx;
      outZ = nz * (b.hd + r);
    }
  }
  // Back to world space.
  return { x: b.x + outX * c + outZ * s, z: b.z - outX * s + outZ * c };
}

/** Keeps a circle inside the ellipse (approximate radial clamp, good for gentle ellipses). */
export function clampToEllipse(p: Vec2, r: number, e: Ellipse): Vec2 {
  const rx = e.rx - r;
  const rz = e.rz - r;
  const k = (p.x / rx) ** 2 + (p.z / rz) ** 2;
  if (k <= 1) return p;
  const f = 1 / Math.sqrt(k);
  return { x: p.x * f, z: p.z * f };
}

/** Resolves a position against every collider. Iterates so corners between boxes settle. */
export function resolve(p: Vec2, r: number, boxes: readonly Box[], bounds: Ellipse): Vec2 {
  let q = clampToEllipse(p, r, bounds);
  for (let iter = 0; iter < 4; iter++) {
    let moved = false;
    for (const b of boxes) {
      const out = resolveCircleBox(q, r, b);
      if (out) {
        q = out;
        moved = true;
      }
    }
    q = clampToEllipse(q, r, bounds);
    if (!moved) break;
  }
  return q;
}

/**
 * Moves from `p` by `d`, in sub-steps no longer than `maxStep`, so a fast move at a
 * low frame rate cannot tunnel through a thin collider.
 */
export function move(
  p: Vec2,
  d: Vec2,
  r: number,
  boxes: readonly Box[],
  bounds: Ellipse,
  maxStep = r * 0.5,
): Vec2 {
  const len = Math.hypot(d.x, d.z);
  const steps = Math.max(1, Math.ceil(len / maxStep));
  let q = p;
  for (let i = 0; i < steps; i++) {
    q = resolve({ x: q.x + d.x / steps, z: q.z + d.z / steps }, r, boxes, bounds);
  }
  return q;
}

export function overlapsAny(p: Vec2, r: number, boxes: readonly Box[], bounds: Ellipse): boolean {
  if ((p.x / (bounds.rx - r)) ** 2 + (p.z / (bounds.rz - r)) ** 2 > 1) return true;
  return boxes.some((b) => resolveCircleBox(p, r, b) !== null);
}
