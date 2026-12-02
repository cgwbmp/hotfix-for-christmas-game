import { useLayoutEffect, useRef } from 'react';
import {
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
} from 'three';

export interface InstanceTransform {
  x: number;
  y?: number;
  z: number;
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

const m = new Matrix4();
const q = new Quaternion();
const p = new Vector3();
const s = new Vector3();
const e = new Euler(0, 0, 0, 'YXZ');

export function composeInstance(t: InstanceTransform, out: Matrix4 = m): Matrix4 {
  e.set(t.rotX ?? 0, t.rotY ?? 0, t.rotZ ?? 0, 'YXZ');
  q.setFromEuler(e);
  p.set(t.x, t.y ?? 0, t.z);
  s.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
  return out.compose(p, q, s);
}

const tint = new Color();

/**
 * Objects on this layer are drawn only into the sun's shadow map (src/world/Scene.tsx enables it on
 * the shadow camera; the play camera sees layer 0 only): a cheap stand-in casts the shadow of a
 * detailed model (T-056, the hangar shells).
 */
export const SHADOW_ONLY_LAYER = 1;

/**
 * One draw call for many copies of one shape (budget: docs/budgets.md). `colors` tints each copy
 * (multiplied with the material's colour and texture). With `cull`, the camera skips the whole
 * mesh when the bounding sphere of all its copies is out of view. With `layer`, the mesh lives only
 * on that layer (a shadow stand-in on SHADOW_ONLY_LAYER is drawn into the shadow map, not on screen).
 */
export function Instanced({
  geometry,
  material,
  items,
  colors,
  castShadow = true,
  receiveShadow = false,
  cull = false,
  layer,
}: {
  geometry: BufferGeometry;
  material: Material;
  items: readonly InstanceTransform[];
  colors?: readonly string[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  cull?: boolean;
  layer?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((t, i) => mesh.setMatrixAt(i, composeInstance(t)));
    mesh.instanceMatrix.needsUpdate = true;
    if (colors) {
      colors.forEach((c, i) => mesh.setColorAt(i, tint.set(c)));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    mesh.computeBoundingSphere();
    if (layer !== undefined) mesh.layers.set(layer);
  }, [items, colors, layer]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={cull}
    />
  );
}
