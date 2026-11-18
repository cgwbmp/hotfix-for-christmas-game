import { createStore } from 'zustand/vanilla';

export interface PerfSample {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export const perfStore = createStore<PerfSample>()(() => ({
  fps: 0,
  frameMs: 0,
  calls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
}));
