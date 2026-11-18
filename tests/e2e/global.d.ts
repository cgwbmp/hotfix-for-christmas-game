import type { TestHook } from '../../src/debug/testHook';

declare global {
  interface Window {
    __game?: TestHook;
  }
}
