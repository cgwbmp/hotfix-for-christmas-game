/**
 * What `check-assets` and the manifest measure in a GLB: triangles drawn by the scene (a mesh used
 * by two nodes counts twice) and the textures it carries.
 */
import type { Document } from '@gltf-transform/core';
import { Primitive } from '@gltf-transform/core';

export function primitiveTriangles(prim: Primitive): number {
  const count = prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION')?.getCount() ?? 0;
  switch (prim.getMode()) {
    case Primitive.Mode.TRIANGLES:
      return Math.floor(count / 3);
    case Primitive.Mode.TRIANGLE_STRIP:
    case Primitive.Mode.TRIANGLE_FAN:
      return Math.max(0, count - 2);
    default:
      return 0;
  }
}

export function countTriangles(doc: Document): number {
  let total = 0;
  for (const scene of doc.getRoot().listScenes()) {
    scene.traverse((node) => {
      for (const prim of node.getMesh()?.listPrimitives() ?? []) total += primitiveTriangles(prim);
    });
  }
  return total;
}

export interface TextureInfo {
  mimeType: string;
  width: number;
  height: number;
}

export function listTextures(doc: Document): TextureInfo[] {
  return doc
    .getRoot()
    .listTextures()
    .map((t) => {
      const [width, height] = t.getSize() ?? [0, 0];
      return { mimeType: t.getMimeType(), width, height };
    });
}
