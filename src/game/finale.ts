import { createStore } from 'zustand/vanilla';
import type { AudioEngine } from '../audio/engine';
import { TAKEOFF_SCORE } from '../audio/score';
import { playSfx } from '../audio/sfx';
import { cameraStore } from '../world/cameraState';
import { CUTSCENE_MS, cutsceneStore } from '../world/cutscene';
import { nowMs } from '../world/fx';
import { setWorldInputEnabled } from '../world/input';
import type { Chat } from './chat';
import type { GameStore } from './store';

/** When the lead reindeer's name was declassified (drives the wipe and blur dissolve). */
export const revealStore = createStore<{ revealedAt: number | null }>()(() => ({
  revealedAt: null,
}));

/** The final card: open right after the cutscene; after a reload it opens from the HUD. */
export const endingStore = createStore<{ open: boolean }>()(() => ({ open: false }));

/**
 * Story close (T-030): navigation solved → the redaction lifts, then the finale
 * chat (which ends in the approve step) → approve → 15 s takeoff → final card.
 */
export function installFinale(store: GameStore, chat: Chat, audio: AudioEngine): void {
  const startCutscene = () => {
    store.getState().setPhoneOpen(false);
    cutsceneStore.setState({ startedAt: nowMs() });
    setWorldInputEnabled(false);
    audio.playTakeoff(TAKEOFF_SCORE);
    // Ends on the wall clock, never on accumulated frame time.
    setTimeout(() => {
      cutsceneStore.setState({ startedAt: null });
      cameraStore.setState({ zoom: 1 });
      setWorldInputEnabled(true);
      store.getState().dispatch({ type: 'cutsceneDone' });
      endingStore.setState({ open: true });
    }, CUTSCENE_MS);
  };

  store.bus.subscribe(({ event }) => {
    if (event.type === 'navigationSolved') {
      revealStore.setState({ revealedAt: nowMs() });
      playSfx('reveal');
      chat.playFinale();
    }
    if (event.type === 'fixApproved') {
      playSfx('approve');
      startCutscene();
    }
  });

  // A reload during the cutscene plays it again from the start.
  if (store.getState().flow === 'ending') startCutscene();
}

/** "Start over" (proposal for T-042): clear the save and reload into a fresh cold open. */
export function startOver(store: GameStore): void {
  store.getState().resetSave();
  store.getState().flush();
  location.reload();
}
