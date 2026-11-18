import { createStore } from 'zustand/vanilla';

/** Play view: top-down follow camera at ~60°. */
export const PITCH = (60 * Math.PI) / 180;
export const DISTANCE = 36;

/**
 * `zoom` scales the camera distance: < 1 is closer (cold open, T-017), 1 is the play view.
 * The rig eases towards it at `zoomRate` (per second); `snap` jumps there on the next frame.
 */
export const cameraStore = createStore<{
  zoom: number;
  zoomRate: number;
  snap: boolean;
  /** Overrides following Mary (takeoff cutscene). */
  target: { x: number; z: number } | null;
}>()(() => ({ zoom: 1, zoomRate: 4, snap: false, target: null }));

/** Cold-open close-up on Mary beside the sleigh. */
export const COLD_OPEN_ZOOM = 0.32;
