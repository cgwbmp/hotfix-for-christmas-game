import { Document } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { coverageMask, padImage, padTextures, type UvTriangles } from './padding';
import type { DecodedImage } from './rig';

type Rgb = [number, number, number];

/** An axis-aligned UV rectangle as two triangles. */
function rect(u0: number, v0: number, u1: number, v1: number): UvTriangles {
  return { uvs: [u0, v0, u1, v0, u1, v1, u0, v1], indices: [0, 1, 2, 0, 2, 3] };
}

/** A Meshy-like atlas: islands painted in their colours on a black background with no gutter. */
function atlas(size: number, islands: { uv: UvTriangles; rgb: Rgb }[]) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data[i * 4 + 3] = 255;
  for (const { uv, rgb } of islands) {
    const { mask } = coverageMask(size, size, [uv]);
    mask.forEach((m, i) => m && data.set([...rgb, 255], i * 4));
  }
  const image: DecodedImage = { data, width: size, height: size };
  return {
    image,
    mask: coverageMask(
      size,
      size,
      islands.map((i) => i.uv),
    ).mask,
  };
}

const luma = (d: ArrayLike<number>, o: number) =>
  0.299 * d[o]! + 0.587 * d[o + 1]! + 0.114 * d[o + 2]!;

/** Halves an image with a 2 × 2 box filter, as mipmap generation does. */
function half(img: DecodedImage): DecodedImage {
  const w = img.width / 2;
  const data = new Uint8Array(w * w * 4);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          s += img.data[((2 * y + dy!) * img.width + 2 * x + dx!) * 4 + c]!;
        data[(y * w + x) * 4 + c] = Math.round(s / 4);
      }
  return { data, width: w, height: w };
}

/**
 * Texels, over the downsized texture and every mip level below it, that cover part of an island
 * yet are darker than 90 % of the darkest island's colour: a dark rim along a UV seam.
 */
function darkRims(image: DecodedImage, mask: Uint8Array, darkest: number): number {
  let level = half(image); // the resize to the shipped size
  let cover = mask;
  let size = image.width;
  let rims = 0;
  while (true) {
    const w = size / 2;
    const next = new Uint8Array(w * w);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++)
        next[y * w + x] =
          cover[2 * y * size + 2 * x]! |
          cover[2 * y * size + 2 * x + 1]! |
          cover[(2 * y + 1) * size + 2 * x]! |
          cover[(2 * y + 1) * size + 2 * x + 1]!;
    for (let i = 0; i < w * w; i++) if (next[i] && luma(level.data, i * 4) < 0.9 * darkest) rims++;
    if (w === 1) return rims;
    cover = next;
    size = w;
    level = half(level);
  }
}

describe('coverageMask', () => {
  it('marks the texels whose centres lie inside the UV triangles', () => {
    const { mask, thin } = coverageMask(8, 8, [rect(0.25, 0.25, 0.75, 0.5)]);
    const marked = [...mask.keys()].filter((i) => mask[i]).map((i) => [i % 8, Math.floor(i / 8)]);
    expect(marked).toEqual([2, 3].flatMap((y) => [2, 3, 4, 5].map((x) => [x, y])));
    expect(thin).toBe(0);
    // A right triangle over a 4 × 4 image: centres with x + y + 1 <= 4 (4 + 3 + 2 + 1 of them).
    const tri = coverageMask(4, 4, [{ uvs: [0, 0, 1, 0, 0, 1], indices: [0, 1, 2] }]);
    expect(tri.mask.reduce((s, v) => s + v, 0)).toBe(10);
    expect(tri.mask[0]).toBe(1);
    expect(tri.mask[15]).toBe(0);
  });

  it('marks the texel under each corner of a triangle too thin to hold a centre', () => {
    // A flat cap: every corner at one UV (a zero-area triangle), as the rig and window linings make.
    const cap = coverageMask(8, 8, [{ uvs: [0.6, 0.1, 0.6, 0.1, 0.6, 0.1], indices: [0, 1, 2] }]);
    expect(cap.thin).toBe(1);
    expect([...cap.mask.keys()].filter((i) => cap.mask[i])).toEqual([0 * 8 + 4]);
    // A sliver between texel centres along x = 2.6 .. 2.9 texels.
    const sliver = coverageMask(8, 8, [
      { uvs: [2.6 / 8, 0.05, 2.9 / 8, 0.05, 2.9 / 8, 0.9], indices: [0, 1, 2] },
    ]);
    expect(sliver.thin).toBe(1);
    expect([...sliver.mask.keys()].filter((i) => sliver.mask[i])).toEqual([2, 7 * 8 + 2]);
  });

  it('takes the union over every mesh that samples the texture', () => {
    const { mask } = coverageMask(8, 8, [rect(0, 0, 0.25, 0.25), rect(0.75, 0.75, 1, 1)]);
    expect(mask.reduce((s, v) => s + v, 0)).toBe(8);
    expect(mask[0]).toBe(1);
    expect(mask[63]).toBe(1);
  });
});

describe('padImage', () => {
  const RED: Rgb = [200, 40, 40];
  const CREAM: Rgb = [240, 225, 190];
  const islands: { uv: UvTriangles; rgb: Rgb }[] = [
    { uv: rect(5 / 64, 7 / 64, 27 / 64, 30 / 64), rgb: RED },
    { uv: rect(33 / 64, 9 / 64, 51 / 64, 55 / 64), rgb: CREAM },
    // Paint that is black on purpose (a screen, a lens): covered, so it must stay black.
    { uv: rect(9 / 64, 41 / 64, 21 / 64, 53 / 64), rgb: [0, 0, 0] },
  ];

  it('leaves no empty texel black, and fills only with island colours', () => {
    const { image, mask } = atlas(64, islands.slice(0, 2));
    const { filled, rings } = padImage(image, mask);
    expect(filled).toBe(mask.length - mask.reduce((s, v) => s + v, 0));
    expect(rings).toBeGreaterThan(1);
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) continue;
      for (let c = 0; c < 3; c++) {
        expect(image.data[i * 4 + c]).toBeGreaterThanOrEqual(Math.min(RED[c]!, CREAM[c]!));
        expect(image.data[i * 4 + c]).toBeLessThanOrEqual(Math.max(RED[c]!, CREAM[c]!));
      }
      expect(image.data[i * 4 + 3]).toBe(255);
    }
  });

  it('keeps covered texels byte for byte, dark paint included', () => {
    const { image, mask } = atlas(64, islands);
    const before = image.data.slice();
    padImage(image, mask);
    for (let i = 0; i < mask.length; i++)
      if (mask[i])
        expect([...image.data.subarray(i * 4, i * 4 + 4)]).toEqual([
          ...before.subarray(i * 4, i * 4 + 4),
        ]);
    // The black island is still there (it was told apart by coverage, not by colour).
    const { mask: black } = coverageMask(64, 64, [islands[2]!.uv]);
    expect(black.some((m, i) => m && image.data[i * 4]! === 0)).toBe(true);
  });

  it('leaves no dark rim at an island edge once downsized and mipped', () => {
    const { image, mask } = atlas(64, islands.slice(0, 2));
    const darkest = Math.min(luma(RED, 0), luma(CREAM, 0));
    // Without padding, the black background bleeds into the islands' edges at every level.
    expect(darkRims(image, mask, darkest)).toBeGreaterThan(20);
    padImage(image, mask);
    expect(darkRims(image, mask, darkest)).toBe(0);
  });

  it('is deterministic', () => {
    const a = atlas(64, islands);
    const b = atlas(64, islands);
    padImage(a.image, a.mask);
    padImage(b.image, b.mask);
    expect(a.image.data).toEqual(b.image.data);
  });

  it('throws on a texture with nothing covered', () => {
    const { image } = atlas(8, []);
    expect(() => padImage(image, new Uint8Array(64))).toThrow(/no covered texel/);
  });
});

describe('padTextures', () => {
  /** A stand-in codec: width, height, then the RGBA bytes. */
  const encodeImage = async ({ data, width, height }: DecodedImage) =>
    Uint8Array.from([width, height, ...data]);
  const decodeImage = async (bytes: Uint8Array): Promise<DecodedImage> => ({
    width: bytes[0]!,
    height: bytes[1]!,
    data: bytes.slice(2),
  });

  it('pads against every primitive that samples the texture, under any material', async () => {
    const left = rect(0, 0, 0.25, 1);
    const right = rect(0.75, 0, 1, 1);
    const { image } = atlas(8, [
      { uv: left, rgb: [200, 40, 40] },
      { uv: right, rgb: [240, 225, 190] },
    ]);
    const before = image.data.slice();
    const doc = new Document();
    const buffer = doc.createBuffer();
    const texture = doc
      .createTexture()
      .setImage(await encodeImage(image))
      .setMimeType('image/png');
    const mesh = doc.createMesh();
    // Two materials on one texture, as Snowall's camera keeps the pole's atlas (keepTexture).
    for (const uv of [left, right]) {
      const material = doc.createMaterial().setBaseColorTexture(texture);
      const prim = doc
        .createPrimitive()
        .setMaterial(material)
        .setAttribute(
          'POSITION',
          doc.createAccessor().setType('VEC3').setArray(new Float32Array(12)).setBuffer(buffer),
        )
        .setAttribute(
          'TEXCOORD_0',
          doc
            .createAccessor()
            .setType('VEC2')
            .setArray(Float32Array.from(uv.uvs))
            .setBuffer(buffer),
        )
        .setIndices(
          doc
            .createAccessor()
            .setType('SCALAR')
            .setArray(Uint32Array.from(uv.indices))
            .setBuffer(buffer),
        );
      mesh.addPrimitive(prim);
    }
    doc.createScene().addChild(doc.createNode().setMesh(mesh));
    let log: string[] = [];
    await doc.transform(padTextures({ decodeImage, encodeImage, onStats: (l) => (log = l) }));

    const after = await decodeImage(texture.getImage()!);
    expect(texture.getMimeType()).toBe('image/png');
    for (let y = 0; y < 8; y++) {
      for (const x of [0, 1, 6, 7]) {
        const o = (y * 8 + x) * 4;
        expect([...after.data.subarray(o, o + 4)]).toEqual([...before.subarray(o, o + 4)]);
      }
      for (const x of [2, 3, 4, 5]) expect(luma(after.data, (y * 8 + x) * 4)).toBeGreaterThan(80);
    }
    expect(log).toEqual([
      'padding: 8x8, 50.0 % covered (0 thin triangles, 0 dark texels kept), filled 50.0 % in 2 rings',
    ]);
  });
});
