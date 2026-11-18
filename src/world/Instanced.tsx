import { useLayoutEffect, useRef } from 'react';
import {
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

/** One draw call for many copies of one shape (budget: docs/budgets.md). */
export function Instanced({
  geometry,
  material,
  items,
  castShadow = true,
  receiveShadow = false,
}: {
  geometry: BufferGeometry;
  material: Material;
  items: readonly InstanceTransform[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((t, i) => mesh.setMatrixAt(i, composeInstance(t)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
}
