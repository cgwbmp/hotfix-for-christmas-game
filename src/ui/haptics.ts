/**
 * Short vibration pulses (T-062), in ms: a puzzle action, an attempt that missed, a solve. Kept
 * brief: they back up what the screen and the sound already say.
 */
export const HAPTICS: Record<'tap' | 'miss' | 'solve', number | number[]> = {
  tap: 12,
  miss: [14, 60, 14],
  solve: [24, 70, 24, 70, 40],
};

/**
 * One pulse where the browser can vibrate (Android Chrome); silently nothing elsewhere (iOS
 * Safari, desktop). The mute button silences it too. It never throws, and it waits for the
 * player's first touch: before that Chrome blocks `vibrate` with a console message.
 */
export function pulse(
  kind: keyof typeof HAPTICS,
  muted: boolean,
  nav: Navigator | undefined = globalThis.navigator,
): void {
  if (muted) return;
  try {
    if (typeof nav?.vibrate !== 'function' || nav.userActivation?.hasBeenActive === false) return;
    nav.vibrate(HAPTICS[kind]);
  } catch {
    // Haptics are a nicety: a browser that refuses them changes nothing.
  }
}
