import type { InstanceTransform } from './Instanced';
import { CLEARING, type TreeInstance } from './layout';

/**
 * Forest dressing in code (T-055, ADR 0011): tint and shape variants of the one approved pine,
 * the ring split into sectors so the camera skips trees it cannot see, and snow drifts. Pure data:
 * no React or three objects, so it stays unit-testable.
 */

/** The shipped pine is 1 m tall; × 5 matches the grey-box tree (5.15 m). */
export const PINE_HEIGHT = 5;

/**
 * Tint (multiplies the clay texture) and shape per variant. One InstancedMesh draws them all:
 * the tint is the per-instance colour, the shape is the instance's scale.
 */
export const TREE_VARIANTS = [
  { tint: '#ffffff', width: 1, height: 1 },
  // Deeper, cooler green; tall and slim.
  { tint: '#b9cdb8', width: 0.86, height: 1.14 },
  // Warmer, lighter green; short and round.
  { tint: '#f4f0cf', width: 1.12, height: 0.88 },
] as const;

/**
 * Rows up to this ellipse factor (the two inner rows) are the near band: the full pine, casting
 * shadows onto the clearing. The outer rows use the simplified pine and cast no shadow (they would
 * only shade other trees).
 */
export const NEAR_ROWS_K = 1.25;

/** Angular sectors of the ring: each band of each is one InstancedMesh, culled on its own. */
export const TREE_SECTORS = 8;

export interface PineInstance extends InstanceTransform {
  variant: number;
  /** Ellipse factor of the tree's row: 1 is the clearing's edge. */
  k: number;
}

function hash(n: number): number {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
}

/** Every ring tree as a pine instance: a variant, its shape and a turn, all from the tree index. */
export function pineInstances(trees: readonly TreeInstance[]): PineInstance[] {
  return trees.map((t) => {
    const i = t.seed;
    const variant = Math.floor(hash(i) * TREE_VARIANTS.length) % TREE_VARIANTS.length;
    const v = TREE_VARIANTS[variant]!;
    const s = t.scale * PINE_HEIGHT;
    return {
      x: t.x,
      z: t.z,
      rotY: hash(i + 0.37) * Math.PI * 2,
      sx: s * v.width,
      sy: s * v.height,
      sz: s * v.width,
      variant,
      k: Math.hypot(t.x / CLEARING.rx, t.z / CLEARING.rz),
    };
  });
}

/**
 * The sun (the scene's directional light, src/world/Scene.tsx), metres from the origin. A low dusk
 * sun (ADR 0023): about 35° up (it was 57°), from the same upper left, so the tree sectors that cast
 * into the clearing are unchanged. About 36 m out, as before, so the shadow camera's near plane
 * stays clear of the sun-side trees.
 */
export const SUN_POSITION = [-21, 21, 21] as const;

/**
 * Whether trees at ring angle `a` (radians, on the clearing's ellipse) throw their shadows into the
 * clearing. Shadows fall away from the sun; on the far side of the ring they fall outwards, onto
 * other trees only, so those trees skip the shadow pass.
 */
export function shadowFallsInside(a: number): boolean {
  const [sx, , sz] = SUN_POSITION;
  return CLEARING.rx * Math.cos(a) * -sx + CLEARING.rz * Math.sin(a) * -sz < 0;
}

export interface TreeGroup {
  key: string;
  /** Outer rows: the simplified pine, no shadow. */
  far: boolean;
  /** Near rows whose shadows fall into the clearing. */
  castShadow: boolean;
  items: PineInstance[];
}

/**
 * Splits the ring by angle into `sectors`, and each sector into the near band (inner rows) and the
 * far band. Every tree lands in exactly one group; empty groups are dropped.
 */
export function treeGroups(items: readonly PineInstance[], sectors = TREE_SECTORS): TreeGroup[] {
  const groups = new Map<string, TreeGroup>();
  for (const t of items) {
    const a = (Math.atan2(t.z / CLEARING.rz, t.x / CLEARING.rx) + Math.PI * 2) % (Math.PI * 2);
    const sector = Math.min(sectors - 1, Math.floor((a / (Math.PI * 2)) * sectors));
    const far = t.k > NEAR_ROWS_K;
    const key = `${sector}${far ? 'far' : 'near'}`;
    let g = groups.get(key);
    if (!g) {
      const mid = ((sector + 0.5) / sectors) * Math.PI * 2;
      g = { key, far, castShadow: !far && shadowFallsInside(mid), items: [] };
      groups.set(key, g);
    }
    g.items.push(t);
  }
  return [...groups.values()];
}

/**
 * Soft snow drifts: clusters of squashed spheres along the tree line, just outside the walkable
 * ellipse, so they need no collider. Each cluster is a big mound with two smaller ones beside it.
 */
// Clear of the sleigh's lane out (about 3.3–4.1 rad: the reindeer walk out there in the cutscene),
// and of the south path's ends (layout from the reference, ADR 0020: were 1.15 and 2.05).
export const DRIFT_ANGLES = [0.35, 0.85, 2.35, 2.6, 4.35, 5.0, 6.05] as const;

export function driftInstances(): InstanceTransform[] {
  const out: InstanceTransform[] = [];
  DRIFT_ANGLES.forEach((a, i) => {
    const k = 1.05 + hash(i + 7) * 0.03;
    const cx = Math.cos(a) * CLEARING.rx * k;
    const cz = Math.sin(a) * CLEARING.rz * k;
    // Tangent of the ellipse, so the cluster runs along the tree line.
    const tx = -Math.sin(a) * CLEARING.rx;
    const tz = Math.cos(a) * CLEARING.rz;
    const tl = Math.hypot(tx, tz);
    const big = 1.3 + hash(i + 11) * 0.6;
    const mounds = [
      { d: 0, r: big },
      { d: big * 1.1, r: big * 0.62 },
      { d: -big * 0.95, r: big * 0.48 },
    ];
    for (const m of mounds) {
      out.push({
        x: cx + (tx / tl) * m.d,
        z: cz + (tz / tl) * m.d,
        rotY: Math.atan2(tx, tz),
        // Long along the tree line, shallow towards the clearing.
        sx: m.r * 0.9,
        sy: m.r * 0.42,
        sz: m.r * 1.5,
      });
    }
  });
  return out;
}

/**
 * The ground texture covers this rectangle of the clearing (metres) at `pxPerMetre`; beyond it the
 * texture's edge (plain snow) stretches to the horizon. 64 × 48 m at 16 px/m is a 1024 × 768 canvas,
 * about 4 MB of GPU memory with mipmaps.
 */
export const GROUND_PAINT = { x: [-32, 32], z: [-24, 24], pxPerMetre: 16 } as const;

/** Ground (x, z) in metres → canvas pixel. Canvas y grows towards +z (the camera). */
export function groundPixel(x: number, z: number): { px: number; py: number } {
  return {
    px: (x - GROUND_PAINT.x[0]) * GROUND_PAINT.pxPerMetre,
    py: (z - GROUND_PAINT.z[0]) * GROUND_PAINT.pxPerMetre,
  };
}

/** Ground (x, z) → texture UV, matching groundPixel with the texture's flipY off. */
export function groundUv(x: number, z: number): [number, number] {
  return [
    (x - GROUND_PAINT.x[0]) / (GROUND_PAINT.x[1] - GROUND_PAINT.x[0]),
    (z - GROUND_PAINT.z[0]) / (GROUND_PAINT.z[1] - GROUND_PAINT.z[0]),
  ];
}

/** Soft patches of slightly different snow, so the ground is not one flat colour. */
export function snowPatches(): { x: number; z: number; r: number; light: boolean }[] {
  return Array.from({ length: 40 }, (_, i) => ({
    // 8 m clear of the edge, whose pixels stretch to the horizon.
    x: GROUND_PAINT.x[0] + 8 + hash(i + 101) * (GROUND_PAINT.x[1] - GROUND_PAINT.x[0] - 16),
    z: GROUND_PAINT.z[0] + 8 + hash(i + 202) * (GROUND_PAINT.z[1] - GROUND_PAINT.z[0] - 16),
    r: 2 + hash(i + 303) * 5,
    light: hash(i + 404) > 0.5,
  }));
}
