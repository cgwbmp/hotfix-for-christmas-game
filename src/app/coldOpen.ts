import { createStore } from 'zustand/vanilla';
import type { Chat } from '../game/chat';
import type { GameStore } from '../game/store';
import { cameraStore, COLD_OPEN_ZOOM } from '../world/cameraState';
import { setWorldInputEnabled } from '../world/input';

/** UI state of the opening beat (T-017). */
export const coldOpenStore = createStore<{ moveHint: boolean }>()(() => ({ moveHint: false }));

/** First line: the chat opens by itself while the camera is close on Mary. */
const OPEN_PHONE_ON = 'coldOpen.added';
/** Line after which the camera pulls out and Mary can walk. */
const PULL_OUT_AFTER = 'coldOpen.snowall';
/** Time to read Snowall's line before the chat closes and the camera pulls out. */
const READ_LAST_LINE_MS = 1800;

/**
 * First visit only (returning players have progress and boot straight to play):
 * close-up on Mary; the chat opens by itself with the first line and the
 * cold-open lines arrive in it; then the chat closes, the camera eases out,
 * walking unlocks and a movement hint pulses until the first step.
 */
export function startColdOpen(store: GameStore, chat: Chat): void {
  if (store.getState().flow !== 'coldOpen') return;
  // Reloaded after the pull-out line but before the first step: go straight to play.
  const resumed = store.getState().chat.delivered.includes(PULL_OUT_AFTER);
  cameraStore.setState({ zoom: resumed ? 1 : COLD_OPEN_ZOOM, snap: true });
  setWorldInputEnabled(resumed);
  if (resumed) coldOpenStore.setState({ moveHint: true });

  let phoneAutoOpened = false;
  const pullOut = () => {
    off();
    if (store.getState().flow !== 'coldOpen') return;
    // Close the chat only if it is still the one we opened (the player may have closed it).
    if (phoneAutoOpened && store.getState().session.phoneOpen) store.getState().setPhoneOpen(false);
    cameraStore.setState({ zoom: 1, zoomRate: 1.2 });
    // Back to normal follow easing once the pull-out has had time to land.
    setTimeout(() => cameraStore.setState({ zoomRate: 4 }), 3000);
    setWorldInputEnabled(true);
    coldOpenStore.setState({ moveHint: true });
  };
  const off = resumed
    ? () => {}
    : chat.events.subscribe((e) => {
        if (e.type !== 'delivered') return;
        if (e.message.id === OPEN_PHONE_ON && !store.getState().session.overlay) {
          phoneAutoOpened = true;
          store.getState().setPhoneOpen(true);
        }
        if (e.message.id === PULL_OUT_AFTER) setTimeout(pullOut, READ_LAST_LINE_MS);
      });
  chat.playColdOpen();

  // The first step ends the cold open; reloading after that skips it.
  const unsub = store.subscribe((s) => {
    if (s.flow !== 'coldOpen') {
      unsub();
      off();
      if (phoneAutoOpened && s.session.phoneOpen) store.getState().setPhoneOpen(false);
      coldOpenStore.setState({ moveHint: false });
      cameraStore.setState({ zoom: 1 });
      setWorldInputEnabled(true);
    }
  });
}
