import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { EXPOSURE, installClayShading, STUDIO_LIGHTS, TONE_MAPPING } from '../../world/look';
import { clayFromSvg, type ClayOptions } from './clayFromSvg';

/**
 * The dev-only `?capture=sprites` page (T-059). It renders each sprite in SPRITES with the world's
 * clay look (src/world/look.ts: tone mapping, exposure, the clay shader edit, and the daylight
 * studio sun and sky, not the forest's dusk: ADR 0023), on a transparent background, and hands the
 * raw pixels to tools/capture-sprites.ts, which encodes them. Nothing here ships: main.tsx imports it only under `import.meta.env.DEV`.
 */

export interface SpriteDef {
  /** `<group>/<name>`: the file is public/assets/sprites/<group>/<name>.<format>. */
  id: string;
  /** Output size in pixels (the tool encodes at this size). */
  width: number;
  height: number;
  /** The SVG viewBox the piece is drawn in: x, y, width, height. */
  viewBox: readonly [number, number, number, number];
  /** An MVP glyph, turned into clay by clayFromSvg. */
  svg?: ReactElement;
  /** Or any three object, in viewBox units (y up, seen from +z). */
  build?: (ctx: { renderer: WebGLRenderer }) => Promise<Object3D> | Object3D;
  clay?: ClayOptions;
  /** Soft drop shadow on the transparent ground (default on). */
  shadow?: boolean;
  format?: 'webp' | 'png';
  /** Rendered for another tool (tools/capture-og.ts), never written by `pnpm sprites`. */
  tool?: 'og';
}

/** Supersampling: rendered this many times larger, then downscaled by the tool (smooth edges). */
export const SUPERSAMPLE = 3;

/**
 * The sun and sky turned into sprite space: the sprite's face plays the ground, so world up (+y) is
 * the viewer (+z) and the sun stays upper left (bible: "soft, warm studio light from the upper left").
 */
const SUN_DIRECTION = [-14, 14, 30] as const;

export interface CaptureApi {
  ready: boolean;
  list(): {
    id: string;
    width: number;
    height: number;
    format: 'webp' | 'png';
    supersample: number;
    tool?: 'og';
  }[];
  /** Renders one sprite at SUPERSAMPLE× and returns its RGBA rows, top first, as base64. */
  render(id: string): Promise<string>;
}

declare global {
  interface Window {
    __capture?: CaptureApi;
  }
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

export function svgMarkup(def: SpriteDef): string {
  const [x, y, w, h] = def.viewBox;
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">`;
  const inner = renderToStaticMarkup(def.svg!);
  // A glyph that draws its own <svg> keeps its content; a bare <g> or <path> gets wrapped.
  return inner.startsWith('<svg') ? inner.replace(/^<svg[^>]*>/, open) : `${open}${inner}</svg>`;
}

export function startCapture(root: HTMLElement, sprites: readonly SpriteDef[]): void {
  installClayShading();
  const canvas = document.createElement('canvas');
  root.appendChild(canvas);
  // Straight (not premultiplied) alpha and a kept buffer, so readPixels returns what was drawn.
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    antialias: false,
  });
  renderer.setPixelRatio(1);
  renderer.toneMapping = TONE_MAPPING;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const byId = new Map(sprites.map((s) => [s.id, s]));

  async function render(id: string): Promise<string> {
    const def = byId.get(id);
    if (!def) throw new Error(`capture: unknown sprite ${id}`);
    const [vx, vy, vw, vh] = def.viewBox;
    const size = Math.max(vw, vh);
    const scene = new Scene();
    const sky = new HemisphereLight(
      STUDIO_LIGHTS.sky.color,
      STUDIO_LIGHTS.sky.ground,
      STUDIO_LIGHTS.sky.intensity,
    );
    sky.position.set(0, 0, 1);
    scene.add(sky);
    const sun = new DirectionalLight(STUDIO_LIGHTS.sun.color, STUDIO_LIGHTS.sun.intensity);
    const cx = vx + vw / 2;
    const cy = -(vy + vh / 2);
    const [sx, sy, sz] = SUN_DIRECTION;
    const k = size / Math.hypot(sx, sy, sz);
    sun.position.set(cx + sx * k * 2, cy + sy * k * 2, sz * k * 2);
    sun.target.position.set(cx, cy, 0);
    scene.add(sun, sun.target);
    if (def.shadow !== false) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.radius = STUDIO_LIGHTS.shadowRadius;
      sun.shadow.intensity = STUDIO_LIGHTS.shadowIntensity;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = size * 0.002;
      const cam = sun.shadow.camera;
      cam.left = -size;
      cam.right = size;
      cam.top = size;
      cam.bottom = -size;
      cam.near = 0.1;
      cam.far = size * 6;
      cam.updateProjectionMatrix();
      const ground = new Mesh(
        new PlaneGeometry(vw * 3, vh * 3),
        new ShadowMaterial({ color: 0x2a160c, opacity: 0.3 }),
      );
      ground.position.set(cx, cy, 0);
      ground.receiveShadow = true;
      scene.add(ground);
    }
    const w = def.width * SUPERSAMPLE;
    const h = def.height * SUPERSAMPLE;
    const piece = def.build
      ? await def.build({ renderer })
      : await clayFromSvg(svgMarkup(def), def.viewBox, w, h, def.clay);
    scene.add(piece);

    const camera = new OrthographicCamera(vx, vx + vw, -vy, -(vy + vh), 0.1, size * 20);
    camera.position.set(0, 0, size * 10);
    camera.lookAt(0, 0, 0);

    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    // GL rows run bottom-up.
    const out = new Uint8Array(w * h * 4);
    const row = w * 4;
    for (let r = 0; r < h; r++) out.set(pixels.subarray(r * row, (r + 1) * row), (h - 1 - r) * row);
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as MeshStandardMaterial;
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.dispose();
    });
    return toBase64(out);
  }

  window.__capture = {
    ready: true,
    list: () =>
      sprites.map((s) => ({
        id: s.id,
        width: s.width,
        height: s.height,
        format: s.format ?? 'webp',
        supersample: SUPERSAMPLE,
        tool: s.tool,
      })),
    render,
  };
}
