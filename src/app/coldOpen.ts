import { createStore } from 'zustand/vanilla';
import type { Chat } from '../game/chat';
import type { GameStore } from '../game/store';
import {
  COLD_OPEN_CLOSE,
  COLD_OPEN_LOOK,
  COLD_OPEN_RETURN,
  SANTA_HOLD_MS,
  pathMs,
} from '../world/cameraPath';
import { cameraStore, COLD_OPEN_ZOOM } from '../world/cameraState';
import { nowMs, worldFx } from '../world/fx';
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
 * close-up on Mary; her phone buzzes, she reacts and the chat opens by itself with the first line;
 * the camera swings across to Santa knocking at his window while the cold-open lines arrive
 * (src/world/cameraPath.ts, T-060); then the chat closes, the camera comes back to Mary and pulls
 * out, walking unlocks and a movement hint pulses until the first step.
 *
 * Two steps since the intro card (T-091, ADR 0021): at boot the camera already sits close on Mary
 * behind the card, with walking locked; the returned function plays the beat (the chat, the buzz,
 * the swing across) once the card has gone. Nothing in the beat starts before the click.
 */
export function prepareColdOpen(store: GameStore, chat: Chat): () => void {
  if (store.getState().flow !== 'coldOpen') return () => {};
  // Reloaded after the pull-out line but before the first step: go straight to play.
  const resumed = store.getState().chat.delivered.includes(PULL_OUT_AFTER);
  cameraStore.setState({
    zoom: resumed ? 1 : COLD_OPEN_ZOOM,
    snap: true,
    shot: resumed ? null : { path: COLD_OPEN_CLOSE, at: nowMs() },
  });
  setWorldInputEnabled(resumed);

  let phoneAutoOpened = false;
  let off = () => {};
  const pullOut = () => {
    // A slow load starts the look across late (src/world/Mary.tsx): let it reach Santa first.
    const shot = cameraStore.getState().shot;
    const wait =
      shot?.path === COLD_OPEN_LOOK ? shot.at + pathMs(shot.path) + SANTA_HOLD_MS - nowMs() : 0;
    if (wait > 0) return void setTimeout(pullOut, wait);
    off();
    if (store.getState().flow !== 'coldOpen') return;
    // Close the chat only if it is still the one we opened (the player may have closed it).
    if (phoneAutoOpened && store.getState().session.phoneOpen) store.getState().setPhoneOpen(false);
    cameraStore.setState({ shot: { path: COLD_OPEN_RETURN, at: nowMs() } });
    worldFx.buzzAt = null;
    // Walking unlocks once the camera has landed on Mary in the play view.
    setTimeout(() => {
      if (store.getState().flow !== 'coldOpen') return;
      cameraStore.setState({ shot: null });
      setWorldInputEnabled(true);
      coldOpenStore.setState({ moveHint: true });
    }, pathMs(COLD_OPEN_RETURN));
  };

  // The first step ends the cold open; reloading after that skips it.
  const unsub = store.subscribe((s) => {
    if (s.flow !== 'coldOpen') {
      unsub();
      off();
      if (phoneAutoOpened && s.session.phoneOpen) store.getState().setPhoneOpen(false);
      coldOpenStore.setState({ moveHint: false });
      cameraStore.setState({ shot: null, zoom: 1 });
      worldFx.buzzAt = null;
      setWorldInputEnabled(true);
    }
  });

  let played = false;
  return () => {
    if (played || store.getState().flow !== 'coldOpen') return;
    played = true;
    if (resumed) {
      coldOpenStore.setState({ moveHint: true });
    } else {
      off = chat.events.subscribe((e) => {
        if (e.type !== 'delivered') return;
        if (e.message.id === OPEN_PHONE_ON) {
          // Mary reacts, and the camera starts its look across (src/world/Mary.tsx).
          worldFx.buzzAt = nowMs();
          if (!store.getState().session.overlay) {
            phoneAutoOpened = true;
            store.getState().setPhoneOpen(true);
          }
        }
        if (e.message.id === PULL_OUT_AFTER) setTimeout(pullOut, READ_LAST_LINE_MS);
      });
    }
    chat.playColdOpen();
  };
}
