import type { Camera, Material, Mesh, Object3D, WebGLRenderer } from 'three';
import { createStore } from 'zustand/vanilla';
import { ASSETS } from '../game/assets.manifest';

/**
 * Shader warm-up behind the intro card (ADR 0027): the forest counts as ready (`sceneReady`) only
 * once nothing is left to compile. A model compiles its shaders the first time it draws, and the
 * forest stops drawing under a puzzle, so a model that streamed in late compiled on the first frame
 * after the puzzle closed: a 3.4–4.6 s freeze on software WebGL (T-089).
 *
 * - `loading`: every shipped GLB is loading. A failed one counts as settled (its grey box stays).
 * - `mounting`: all are loaded; waiting until each loaded model is in the scene for two frames in
 *   a row (on its first frame a model may still change its materials, e.g. Santa's lamplight).
 * - `compiling`: `precompile` runs over the whole scene, hidden objects included (the takeoff's
 *   drop shadow).
 * - `checking`: waiting for a drawn frame that links no new program (the shadow pass's depth
 *   shaders compile only when a frame draws).
 * - `ready`: the forest counts as ready.
 */
export type WarmupPhase = 'loading' | 'mounting' | 'compiling' | 'checking' | 'ready';

export interface WarmupState {
  phase: WarmupPhase;
  /** Models still loading. */
  waiting: readonly string[];
  /** Frames in a row that had every loaded model in the scene. */
  mountedFrames: number;
  /** The renderer's program count at the previous frame, while checking. */
  programs: number | null;
}

export type WarmupEvent =
  | { type: 'settled'; id: string }
  | { type: 'frame'; mounted: boolean; programs: number }
  | { type: 'compiled' };

export function warmupStart(ids: readonly string[]): WarmupState {
  return {
    phase: ids.length ? 'loading' : 'mounting',
    waiting: [...ids],
    mountedFrames: 0,
    programs: null,
  };
}

/** The page's warm-up, over every shipped GLB (the forest draws them all). */
export const warmupStore = createStore<WarmupState>()(() => warmupStart(Object.keys(ASSETS)));

/** Pure transition. Repeated events (a model settling twice) change nothing. */
export function warmupStep(s: WarmupState, e: WarmupEvent): WarmupState {
  switch (e.type) {
    case 'settled': {
      if (!s.waiting.includes(e.id)) return s;
      const waiting = s.waiting.filter((id) => id !== e.id);
      return {
        ...s,
        waiting,
        phase: s.phase === 'loading' && !waiting.length ? 'mounting' : s.phase,
      };
    }
    case 'frame':
      if (s.phase === 'mounting') {
        const mountedFrames = e.mounted ? s.mountedFrames + 1 : 0;
        return { ...s, mountedFrames, phase: mountedFrames >= 2 ? 'compiling' : s.phase };
      }
      if (s.phase === 'checking') {
        if (s.programs === e.programs) return { ...s, phase: 'ready' };
        return { ...s, programs: e.programs };
      }
      return s;
    case 'compiled':
      return s.phase === 'compiling' ? { ...s, phase: 'checking', programs: null } : s;
  }
}

/** The materials drawn by meshes, points, lines and sprites under `root`. */
function materialsIn(root: Object3D): Set<Material> {
  const out = new Set<Material>();
  root.traverse((o) => {
    const m = (o as Mesh).material;
    if (!m) return;
    for (const one of Array.isArray(m) ? m : [m]) out.add(one);
  });
  return out;
}

/**
 * Every loaded model is in `scene`: some material of each is drawn there. The forest uses a
 * model's own materials whether it adds the loaded scene, a clone of it or its baked geometry
 * (`bakedMeshes`), so this holds once the model's component has swapped its grey box out.
 */
export function modelsInScene(scene: Object3D, models: readonly Object3D[]): boolean {
  if (!models.length) return true;
  const drawn = materialsIn(scene);
  return models.every((model) => [...materialsIn(model)].some((m) => drawn.has(m)));
}

/**
 * Compiles every material under `scene` for `camera`: in parallel with `compileAsync` where the
 * browser can (KHR_parallel_shader_compile), otherwise in one go with `compile`. Without the
 * extension `compileAsync` only adds a console warning (software WebGL has none).
 */
export async function precompile(
  renderer: Pick<WebGLRenderer, 'compile' | 'compileAsync' | 'extensions'>,
  scene: Object3D,
  camera: Camera,
): Promise<void> {
  if (renderer.extensions.has('KHR_parallel_shader_compile'))
    await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
}

let countPrograms: (() => number) | null = null;

/** The renderer's live shader program count (`renderer.info.programs`), for the test hook. */
export function shaderPrograms(): number {
  return countPrograms?.() ?? 0;
}

export function registerProgramCounter(fn: (() => number) | null): void {
  countPrograms = fn;
}
