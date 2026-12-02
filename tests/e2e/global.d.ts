import type { TestHook } from '../../src/debug/testHook';

declare global {
  interface Window {
    __game?: TestHook;
    /** Shader programs linked after the forest was ready (`watchAfterReady`, helpers/game.ts). */
    __lateShaderLinks?: number;
    /** The longest gap between animation frames since then (ms). */
    __longestFrame?: number;
  }
}
