import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import {
  modelsInScene,
  precompile,
  warmupStart,
  warmupStep,
  type WarmupEvent,
  type WarmupState,
} from './warmup';

const run = (events: WarmupEvent[], from: WarmupState) => events.reduce(warmupStep, from);
const frame = (mounted: boolean, programs = 0): WarmupEvent => ({
  type: 'frame',
  mounted,
  programs,
});

describe('shader warm-up (ADR 0027)', () => {
  it('waits for every model to load or fail before anything else', () => {
    const s = run(
      [{ type: 'settled', id: 'a' }, frame(true), frame(true), { type: 'compiled' }],
      warmupStart(['a', 'b']),
    );
    expect(s.phase).toBe('loading');
    expect(s.waiting).toEqual(['b']);
    // The same model settling again (a remount) changes nothing.
    expect(warmupStep(s, { type: 'settled', id: 'a' })).toBe(s);
    expect(warmupStep(s, { type: 'settled', id: 'b' }).phase).toBe('mounting');
  });

  it('compiles after two frames in a row with every model in the scene', () => {
    const start = warmupStart([]);
    expect(start.phase).toBe('mounting');
    expect(run([frame(true)], start).phase).toBe('mounting');
    // A frame without them starts the count again.
    expect(run([frame(true), frame(false), frame(true)], start).phase).toBe('mounting');
    expect(run([frame(true), frame(true)], start).phase).toBe('compiling');
  });

  it('is ready only after a drawn frame that links no new program', () => {
    const compiled = run([frame(true), frame(true), { type: 'compiled' }], warmupStart([]));
    expect(compiled.phase).toBe('checking');
    // The first frame after the compile only sets the count; shadow passes still link programs.
    const s = run([frame(true, 40), frame(true, 43)], compiled);
    expect(s.phase).toBe('checking');
    expect(run([frame(true, 43)], s).phase).toBe('ready');
  });

  it('ignores frames while compiling and a compile result outside it', () => {
    const compiling = run([frame(true), frame(true)], warmupStart([]));
    expect(run([frame(true, 5), frame(true, 5)], compiling).phase).toBe('compiling');
    const loading = warmupStart(['a']);
    expect(warmupStep(loading, { type: 'compiled' })).toBe(loading);
  });
});

describe('modelsInScene', () => {
  const model = () => {
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
    return g;
  };

  it('is false until each model, or a clone sharing its materials, is in the scene', () => {
    const scene = new Scene();
    const a = model();
    const b = model();
    expect(modelsInScene(scene, [a, b])).toBe(false);
    scene.add(a);
    expect(modelsInScene(scene, [a, b])).toBe(false);
    // A clone or baked copy draws the model's own materials.
    scene.add(b.clone());
    expect(modelsInScene(scene, [a, b])).toBe(true);
  });

  it('is true with no models (all failed: the grey boxes stay)', () => {
    expect(modelsInScene(new Scene(), [])).toBe(true);
  });
});

describe('precompile', () => {
  const renderer = (parallel: boolean) => {
    const calls: string[] = [];
    return {
      calls,
      r: {
        extensions: { has: (name: string) => parallel && name === 'KHR_parallel_shader_compile' },
        compile: () => {
          calls.push('compile');
          return new Set();
        },
        compileAsync: () => {
          calls.push('compileAsync');
          return Promise.resolve(new Scene());
        },
      } as unknown as Parameters<typeof precompile>[0],
    };
  };

  it('compiles in parallel where the browser can, in one go where it cannot', async () => {
    for (const parallel of [true, false]) {
      const { r, calls } = renderer(parallel);
      await precompile(r, new Scene(), new PerspectiveCamera());
      expect(calls).toEqual([parallel ? 'compileAsync' : 'compile']);
    }
  });
});
