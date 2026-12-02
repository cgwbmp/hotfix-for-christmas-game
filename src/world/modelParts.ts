import {
  BufferAttribute,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';

export interface BakedMesh {
  geometry: BufferGeometry;
  material: Material;
}

/** Copies an attribute to plain floats (meshopt quantizes positions and normals to integers). */
function toFloat(attr: BufferAttribute | import('three').InterleavedBufferAttribute) {
  const out = new Float32Array(attr.count * attr.itemSize);
  for (let i = 0; i < attr.count; i++) {
    for (let k = 0; k < attr.itemSize; k++) out[i * attr.itemSize + k] = attr.getComponent(i, k);
  }
  return new BufferAttribute(out, attr.itemSize);
}

/**
 * The meshes of a loaded static GLB with their node transforms baked into float geometry, in the
 * model's own metres, for instancing (src/world/assets.ts: the bare geometry is quantized and not
 * in metres). Shares nothing with the cached GLB, so the copies can be disposed with their meshes.
 */
export function bakedMeshes(root: Object3D): BakedMesh[] {
  root.updateMatrixWorld(true);
  const out: BakedMesh[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone();
    for (const name of ['position', 'normal'] as const) {
      const attr = geometry.getAttribute(name);
      if (attr) geometry.setAttribute(name, toFloat(attr));
    }
    geometry.applyMatrix4(mesh.matrixWorld);
    out.push({ geometry, material: mesh.material as Material });
  });
  return out;
}
