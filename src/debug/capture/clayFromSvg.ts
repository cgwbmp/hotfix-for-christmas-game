import {
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';

/**
 * Turns an MVP puzzle glyph (SVG markup) into clay (T-059, dev-only capture).
 *
 * Each drawn element of the SVG is rasterised on its own, fill and stroke apart, exactly as the
 * browser draws it. Its silhouette becomes a clay layer: a height field rises from the outline
 * (a round coil for a stroke, a pillowed slab with soft shoulders for a fill, plus a faint
 * hand-pressed noise), and is lit as a normal map by the world's clay material. Layers stack in
 * document order, a little apart, so they cast soft shadows on each other.
 *
 * The silhouettes are the MVP's own pixels, so every shape distinction the vector pieces had
 * survives into the sprite; nothing is offset or re-triangulated.
 */

export interface ClayOptions {
  /** Shoulder radius of a filled slab, in viewBox units per 100 (default 9). */
  bevel?: number;
  /** Gap between stacked layers, in viewBox units per 100 (default 1.2). */
  layer?: number;
  /** Height of the lowest layer above the ground, for its drop shadow (default 4). */
  lift?: number;
  /** Material roughness: matte clay by default. */
  roughness?: number;
  /** Strength of the hand-pressed noise, 0 to turn it off (default 1). */
  pressed?: number;
}

/** How strongly the height field tilts the normals: rounder-looking clay than the true profile. */
const RELIEF = 1.6;

const DRAWN = 'path, circle, rect, ellipse, line, polyline, polygon';

async function rasterise(markup: string, width: number, height: number): Promise<ImageData> {
  const img = new Image(width, height);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, width, height);
  return g.getImageData(0, 0, width, height);
}

/** Exact squared Euclidean distance transform along one line (Felzenszwalb & Huttenlocher). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    while (s <= z[k]!) {
      k--;
      s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    d[q] = (q - v[k]!) * (q - v[k]!) + f[v[k]!]!;
  }
}

/** Distance in pixels from each inside pixel to the nearest outside one (0 outside). */
function insideDistance(alpha: Uint8ClampedArray, w: number, h: number): Float32Array {
  const INF = 1e20;
  const grid = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) grid[i] = alpha[i * 4 + 3]! >= 128 ? INF : 0;
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x]!;
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y]!;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x]!;
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x]!;
  }
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(grid[i]!);
  return out;
}

/** Smooth value noise with a fixed seed: the faint fingerprints, identical on every capture. */
function pressedNoise(w: number, h: number, cell: number): Float32Array {
  let seed = 20261120;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const gw = Math.ceil(w / cell) + 2;
  const gh = Math.ceil(h / cell) + 2;
  const lattice = Float32Array.from({ length: gw * gh }, rand);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const gy = y / cell;
    const y0 = Math.floor(gy);
    const fy = smooth(gy - y0);
    for (let x = 0; x < w; x++) {
      const gx = x / cell;
      const x0 = Math.floor(gx);
      const fx = smooth(gx - x0);
      const a = lattice[y0 * gw + x0]!;
      const b = lattice[y0 * gw + x0 + 1]!;
      const c = lattice[(y0 + 1) * gw + x0]!;
      const e = lattice[(y0 + 1) * gw + x0 + 1]!;
      out[y * w + x] = a + (b - a) * fx + (c + (e - c) * fx - (a + (b - a) * fx)) * fy;
    }
  }
  return out;
}

/** A tangent-space normal map from a height field (pixel units), y flipped for the plane's v. */
function normalCanvas(height: Float32Array, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(w, h);
  const at = (x: number, y: number) =>
    height[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hx = (at(x + 1, y) - at(x - 1, y)) / 2;
      const hy = (at(x, y + 1) - at(x, y - 1)) / 2;
      // u runs right and v up, while image rows run down: n = (-dh/dx, +dh/dy, 1).
      const len = Math.hypot(hx, hy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = Math.round(((-hx / len) * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round(((hy / len) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

function imageCanvas(data: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = data.width;
  canvas.height = data.height;
  canvas.getContext('2d')!.putImageData(data, 0, 0);
  return canvas;
}

/**
 * Builds the clay layers of `markup` (an `<svg>` with a viewBox) at `width` × `height` pixels.
 * The group is in viewBox units with y up (the viewBox's top-left at (vx, -vy)), facing +z.
 */
export async function clayFromSvg(
  markup: string,
  viewBox: readonly [number, number, number, number],
  width: number,
  height: number,
  opts: ClayOptions = {},
): Promise<Group> {
  const [vx, vy, vw, vh] = viewBox;
  const unitsPerPx = vw / width;
  const scale = Math.max(vw, vh) / 100;
  const bevelPx = ((opts.bevel ?? 9) * scale) / unitsPerPx;
  const layerGap = (opts.layer ?? 1.2) * scale;
  const lift = (opts.lift ?? 4) * scale;
  const pressed = opts.pressed ?? 1;
  const noise = pressedNoise(width, height, Math.max(4, Math.round(width / 18)));

  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const leaves = [...doc.documentElement.querySelectorAll(DRAWN)].filter(
    (el) => !el.closest('defs, pattern, marker, clipPath, mask'),
  );
  const serializer = new XMLSerializer();
  const group = new Group();
  let layer = 0;
  for (let i = 0; i < leaves.length; i++) {
    for (const part of ['fill', 'stroke'] as const) {
      const clone = doc.documentElement.cloneNode(true) as Element;
      const cloneLeaves = [...clone.querySelectorAll(DRAWN)].filter(
        (el) => !el.closest('defs, pattern, marker, clipPath, mask'),
      );
      cloneLeaves.forEach((el, k) => {
        if (k !== i) el.setAttribute('visibility', 'hidden');
      });
      const leaf = cloneLeaves[i]!;
      leaf.setAttribute(part === 'fill' ? 'stroke' : 'fill', 'none');
      const data = await rasterise(serializer.serializeToString(clone), width, height);
      const dist = insideDistance(data.data, width, height);
      let maxDist = 0;
      for (let k = 0; k < dist.length; k++) if (dist[k]! > maxDist) maxDist = dist[k]!;
      if (maxDist < 1) continue;

      // A stroke is a round coil; a fill gets soft round shoulders up to its bevel.
      const radius = part === 'stroke' ? maxDist : Math.min(bevelPx, maxDist);
      const heightField = new Float32Array(width * height);
      for (let k = 0; k < dist.length; k++) {
        const d = dist[k]!;
        if (d <= 0) continue;
        const t = Math.min(d - 0.5, radius);
        const shoulder = Math.sqrt(Math.max(0, radius * radius - (radius - t) * (radius - t)));
        heightField[k] =
          shoulder + noise[k]! * pressed * Math.min(1, d / radius) * (bevelPx * 0.12);
      }

      const map = new CanvasTexture(imageCanvas(data));
      map.colorSpace = SRGBColorSpace;
      const normalMap = new CanvasTexture(normalCanvas(heightField, width, height));
      const material = new MeshStandardMaterial({
        map,
        normalMap,
        normalScale: new Vector2(RELIEF, RELIEF),
        roughness: opts.roughness ?? 0.88,
        metalness: 0,
        alphaTest: 0.5,
        // A one-sided quad facing the sun would otherwise cast nothing.
        shadowSide: DoubleSide,
      });
      const mesh = new Mesh(new PlaneGeometry(vw, vh), material);
      mesh.position.set(vx + vw / 2, -(vy + vh / 2), lift + layer * layerGap);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      layer++;
    }
  }
  return group;
}
