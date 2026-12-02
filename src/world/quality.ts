import { createStore } from 'zustand/vanilla';

/** Adaptive quality (docs/budgets.md): steps applied in order while fps stays low. */
export interface QualityState {
  dprCap: number;
  /**
   * The costly parts of the clay look (T-057, ADR 0013; there is no post-processing pass): the
   * 2048² soft shadow map and the glow halos. Off: a 1024² shadow map and no halos.
   */
  softEffects: boolean;
  /** Human-readable steps taken, shown in the perf overlay. */
  log: string[];
}

export type QualityStep = { kind: 'dpr'; cap: number } | { kind: 'effects-off' };

export const QUALITY_STEPS: readonly QualityStep[] = [
  { kind: 'dpr', cap: 1.5 },
  { kind: 'dpr', cap: 1 },
  { kind: 'effects-off' },
];

export const MAX_DPR = 2;

export function initialQuality(): QualityState {
  return { dprCap: MAX_DPR, softEffects: true, log: [] };
}

/** Applies the next step that changes anything; returns null when nothing is left. */
export function degrade(state: QualityState): QualityState | null {
  for (const step of QUALITY_STEPS) {
    if (step.kind === 'dpr' && step.cap < state.dprCap) {
      return { ...state, dprCap: step.cap, log: [...state.log, `DPR → ${step.cap}`] };
    }
    if (step.kind === 'effects-off' && state.softEffects) {
      return { ...state, softEffects: false, log: [...state.log, 'soft effects off'] };
    }
  }
  return null;
}

/** The sun's shadow map, per side: the soft 2048² one, or 1024² once soft effects are off. */
export function shadowMapSize(softEffects: boolean): number {
  return softEffects ? 2048 : 1024;
}

/**
 * Watches frame times. `sample` returns true when the average fps over the last
 * `windowMs` has been below `minFps`; the window then restarts so the next step
 * gets a fresh 3 s to show its effect.
 */
export function createFpsMonitor(minFps = 45, windowMs = 3000) {
  let elapsed = 0;
  let frames = 0;
  return {
    sample(dtMs: number): boolean {
      // Ignore huge gaps (tab in background, debugger pause).
      if (dtMs <= 0 || dtMs > 1000) return false;
      elapsed += dtMs;
      frames += 1;
      if (elapsed < windowMs) return false;
      const fps = (frames * 1000) / elapsed;
      elapsed = 0;
      frames = 0;
      return fps < minFps;
    },
  };
}

export const qualityStore = createStore<QualityState>()(() => initialQuality());
