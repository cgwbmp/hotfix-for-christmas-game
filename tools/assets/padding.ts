/**
 * Texture edge padding (T-094, ADR 0024). Meshy's atlases are hundreds of small UV islands on a
 * black background with little or no gutter; resizing and mipmapping blend that black into the
 * islands' edges, and every UV seam renders as a dark crack. This step fills the background by
 * growing each island's edge colours outward, ring by ring, until no texel is left empty, so no
 * black reaches an island at the shipped size or at any mip level.
 *
 * Empty means outside the UV coverage, never "dark": some models paint near-black on purpose
 * (Snowall's screen, lenses, knobs). Covered texels are those whose centres lie inside a UV
 * triangle (the clean-up's `rasterUv`), plus the texel under each corner of a triangle too thin
 * to hold a centre: the flat caps, balls and window linings sample one texel through a
 * zero-area UV triangle. Covered texels keep their bytes.
 *
 * Runs on every base-colour texture after the rig, clean-up and bake steps (so it pads the final
 * colours and the final UVs) and before the resize and KTX2 encode. Deterministic.
 */
import type { Document, Texture, Transform } from '@gltf-transform/core';
import { Primitive } from '@gltf-transform/core';
import { GAP_LEVEL, rasterUv } from './cleanup.ts';
import type { DecodedImage } from './rig.ts';

/** One primitive's UVs (glTF: v down the image) and triangle-list indices. */
export interface UvTriangles {
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
}

export interface Coverage {
  /** 1 where a texel is covered, row-major, `width * height`. */
  mask: Uint8Array;
  /** Triangles too thin to hold a texel centre, covered by the texels under their corners. */
  thin: number;
}

/** The texels the meshes' UV triangles cover, at the image's resolution. */
export function coverageMask(width: number, height: number, meshes: readonly UvTriangles[]) {
  const mask = new Uint8Array(width * height);
  let thin = 0;
  const texel = (u: number, v: number) =>
    Math.min(height - 1, Math.max(0, Math.floor(v * height))) * width +
    Math.min(width - 1, Math.max(0, Math.floor(u * width)));
  for (const { uvs, indices } of meshes) {
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const uv = [0, 1, 2].map((k) => {
        const i = indices[t + k]!;
        return [uvs[i * 2]!, uvs[i * 2 + 1]!] as [number, number];
      });
      if (rasterUv(mask, width, height, uv) > 0) continue;
      thin++;
      for (const [u, v] of uv) mask[texel(u, v)] = 1;
    }
  }
  return { mask, thin } satisfies Coverage;
}

/**
 * Fills every texel outside `covered` (in place): each ring of empty texels next to filled ones
 * takes the rounded mean of its filled 8-neighbours from earlier rings, until the image is full.
 * Covered texels are not touched. Returns how many texels were filled and in how many rings.
 */
export function padImage(image: DecodedImage, covered: Uint8Array) {
  const { width: w, height: h, data } = image;
  if (covered.length !== w * h) throw new Error('padding: mask and image sizes differ');
  const known = Uint8Array.from(covered, (v) => (v ? 1 : 0));
  if (!known.includes(1)) throw new Error('padding: no covered texel to grow from');
  const queued = new Uint8Array(w * h);
  const neighbours = (i: number, visit: (j: number) => void) => {
    const x = i % w;
    const y = (i - x) / w;
    for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++)
      for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++)
        if (xx !== x || yy !== y) visit(yy * w + xx);
  };
  let ring: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (known[i]) continue;
    let edge = false;
    neighbours(i, (j) => (edge ||= known[j] === 1));
    if (edge) {
      ring.push(i);
      queued[i] = 1;
    }
  }
  let filled = 0;
  let rings = 0;
  const colour = new Uint8Array(4);
  while (ring.length > 0) {
    // Means first, from earlier rings only, so the order inside a ring does not matter.
    const out = new Uint8Array(ring.length * 4);
    ring.forEach((i, r) => {
      const sum = [0, 0, 0, 0];
      let n = 0;
      neighbours(i, (j) => {
        if (known[j] !== 1) return;
        for (let c = 0; c < 4; c++) sum[c]! += data[j * 4 + c]!;
        n++;
      });
      for (let c = 0; c < 4; c++) colour[c] = Math.round(sum[c]! / n);
      out.set(colour, r * 4);
    });
    const next: number[] = [];
    ring.forEach((i, r) => {
      data.set(out.subarray(r * 4, r * 4 + 4), i * 4);
      known[i] = 1;
    });
    for (const i of ring) {
      neighbours(i, (j) => {
        if (known[j] || queued[j]) return;
        queued[j] = 1;
        next.push(j);
      });
    }
    filled += ring.length;
    rings++;
    ring = next;
  }
  return { filled, rings };
}

/** Every triangle primitive that samples `texture` as its base colour, with that UV set. */
function texturedTriangles(doc: Document, texture: Texture): UvTriangles[] {
  const out: UvTriangles[] = [];
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const material = prim.getMaterial();
      if (material?.getBaseColorTexture() !== texture) continue;
      if (prim.getMode() !== Primitive.Mode.TRIANGLES)
        throw new Error('padding: a textured primitive is not a triangle list');
      const set = material.getBaseColorTextureInfo()?.getTexCoord() ?? 0;
      const uv = prim.getAttribute(`TEXCOORD_${set}`);
      if (!uv) throw new Error(`padding: a textured primitive has no TEXCOORD_${set}`);
      const el: number[] = [];
      const uvs = new Float32Array(uv.getCount() * 2);
      for (let i = 0; i < uv.getCount(); i++) uvs.set(uv.getElement(i, el), i * 2);
      const indices =
        prim.getIndices()?.getArray() ?? Uint32Array.from({ length: uv.getCount() }, (_, i) => i);
      out.push({ uvs, indices });
    }
  }
  return out;
}

/**
 * gltf-transform step: pads every base-colour texture against the UVs of all the primitives that
 * sample it (a split part that keeps the model's texture shares its atlas). Run after the rig,
 * clean-up and bake steps and prune(), before textureCompress() and ktx2().
 */
export function padTextures(options: {
  decodeImage: (bytes: Uint8Array) => Promise<DecodedImage>;
  encodeImage: (image: DecodedImage) => Promise<Uint8Array>;
  onStats?: (log: string[]) => void;
}): Transform {
  const fn: Transform = async (doc: Document) => {
    const log: string[] = [];
    for (const texture of doc.getRoot().listTextures()) {
      const meshes = texturedTriangles(doc, texture);
      const bytes = texture.getImage();
      if (meshes.length === 0 || !bytes) continue;
      const image = await options.decodeImage(bytes);
      const { width: w, height: h, data } = image;
      const { mask, thin } = coverageMask(w, h, meshes);
      let covered = 0;
      let dark = 0;
      for (let i = 0; i < w * h; i++) {
        if (!mask[i]) continue;
        covered++;
        if (data[i * 4]! + data[i * 4 + 1]! + data[i * 4 + 2]! < GAP_LEVEL) dark++;
      }
      const { filled, rings } = padImage(image, mask);
      texture.setImage(await options.encodeImage(image)).setMimeType('image/png');
      const pct = (n: number) => `${((100 * n) / (w * h)).toFixed(1)} %`;
      log.push(
        `padding: ${w}x${h}, ${pct(covered)} covered (${thin} thin triangles, ${dark} dark texels kept), ` +
          `filled ${pct(filled)} in ${rings} rings`,
      );
    }
    options.onStats?.(log);
  };
  Object.defineProperty(fn, 'name', { value: 'padTextures' });
  return fn;
}
