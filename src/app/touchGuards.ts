/**
 * Keeps the browser's own gestures off the game surface (T-012): no page
 * scroll, pinch-zoom or double-tap zoom, except inside the phone thread.
 * CSS does most of it: `touch-action: manipulation` on the game root (no
 * double-tap zoom), `none` on the 3D canvas and the joystick, `pan-y` on lists.
 * Also asks for fullscreen on the first tap where it exists (not iOS Safari).
 */
export function installTouchGuards(): void {
  const inThread = (t: EventTarget | null) =>
    t instanceof Element && t.closest('.phone-messages') !== null;
  // iOS Safari pinch gestures.
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  // Two-finger pinch anywhere but the chat thread. Single-finger panning and
  // double-tap zoom are handled by CSS touch-action, so scrollable lists still scroll
  // and quick repeated taps on puzzle pieces are never swallowed.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1 && !inThread(e.target)) e.preventDefault();
    },
    { passive: false },
  );
  const goFullscreen = () => {
    const el = document.documentElement;
    if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
    if (typeof el.requestFullscreen === 'function') void el.requestFullscreen().catch(() => {});
  };
  window.addEventListener('pointerdown', goFullscreen, { once: true });
}
