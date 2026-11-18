import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { perfStore } from './perf';

/**
 * Inside the Canvas. Reads `renderer.info` before each render, so the numbers
 * are those of the previous frame (three resets them at the start of render).
 */
export function PerfProbe() {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ time: 0, frames: 0 });
  useFrame((_, delta) => {
    const a = acc.current;
    a.time += delta;
    a.frames += 1;
    if (a.time < 0.5) return;
    const { render, memory } = gl.info;
    perfStore.setState({
      fps: Math.round(a.frames / a.time),
      frameMs: Math.round((a.time / a.frames) * 10000) / 10,
      calls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
    });
    a.time = 0;
    a.frames = 0;
  });
  return null;
}
