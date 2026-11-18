import { useSyncExternalStore } from 'react';

/** True on touch-first devices (coarse pointer), or once a touch has happened. */
let touched = false;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  const mq = matchMedia('(pointer: coarse)');
  const onTouch = () => {
    if (!touched) {
      touched = true;
      listeners.forEach((l) => l());
    }
  };
  mq.addEventListener('change', fn);
  window.addEventListener('touchstart', onTouch, { passive: true, once: true });
  return () => {
    listeners.delete(fn);
    mq.removeEventListener('change', fn);
    window.removeEventListener('touchstart', onTouch);
  };
}

export function isTouchDevice(): boolean {
  return touched || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
}

export function useIsTouch(): boolean {
  return useSyncExternalStore(subscribe, isTouchDevice, () => false);
}
