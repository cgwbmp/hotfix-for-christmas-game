import { createStore } from 'zustand/vanilla';
import type { Chat } from '../game/chat';
import type { GameStore } from '../game/store';
import { AudioEngine, type ContextFactory } from './engine';
import { registerSfxPlayer } from './sfx';

/** UI-facing audio state: whether the browser has let sound start yet (T-019). */
export const audioStatus = createStore<{ unlocked: boolean }>()(() => ({ unlocked: false }));

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

/**
 * Connects the engine to the game: mute setting, one music layer per solved
 * station, the phone buzz, tab visibility, and unlocking on the first gesture.
 */
export function installAudio(
  store: GameStore,
  chat: Chat,
  factory: ContextFactory = () => new AudioContext(),
) {
  const s = store.getState();
  const engine = new AudioEngine(factory, { muted: s.settings.muted, layers: s.progress.solved });
  registerSfxPlayer((id, opts) => engine.playSfx(id, opts));

  const onGesture = () => {
    if (engine.state === 'running') return;
    void engine.unlock().then(() => {
      if (engine.state === 'running') audioStatus.setState({ unlocked: true });
    });
  };
  // Kept installed: iOS can move a running context to "interrupted" (calls,
  // Siri); the next gesture resumes it. The silent switch mutes Web Audio and
  // cannot be detected; nothing to do there.
  for (const g of GESTURES) window.addEventListener(g, onGesture, { capture: true, passive: true });

  store.subscribe((next, prev) => {
    if (next.settings.muted !== prev.settings.muted) engine.setMuted(next.settings.muted);
    if (next.progress.solved !== prev.progress.solved) {
      for (const id of next.progress.solved)
        if (!prev.progress.solved.includes(id)) engine.addLayer(id);
    }
  });
  chat.events.subscribe((e) => {
    if (e.type === 'delivered') engine.playSfx('buzz');
  });
  document.addEventListener('visibilitychange', () =>
    engine.setHidden(document.visibilityState === 'hidden'),
  );
  return engine;
}
