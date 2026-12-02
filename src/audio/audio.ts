import { createStore } from 'zustand/vanilla';
import type { Chat } from '../game/chat';
import type { GameStore } from '../game/store';
import { AudioEngine, type ContextFactory } from './engine';
import { playSfx, registerSfxPlayer } from './sfx';

/** UI-facing audio state: whether the browser has let sound start yet (T-019). */
export const audioStatus = createStore<{ unlocked: boolean }>()(() => ({ unlocked: false }));

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

let unlockEngine: () => Promise<void> = () => Promise.resolve();

/**
 * Starts sound from the intro card's click (T-091, ADR 0021): creates or resumes the context and
 * starts the music. Call it inside the gesture's own handler. Resolves once the context runs, or
 * once the browser has refused.
 */
export function unlockAudio(): Promise<void> {
  return unlockEngine();
}

/**
 * Connects the engine to the game: mute setting, one music layer per solved
 * station, the phone's and the HUD's sounds, tab visibility, and unlocking from the intro's click.
 */
export function installAudio(
  store: GameStore,
  chat: Chat,
  factory: ContextFactory = () => new AudioContext(),
) {
  const s = store.getState();
  const engine = new AudioEngine(factory, { muted: s.settings.muted, layers: s.progress.solved });
  registerSfxPlayer((id, opts) => engine.playSfx(id, opts));

  const unlock = () =>
    engine.state === 'running'
      ? Promise.resolve()
      : engine.unlock().then(() => {
          if (engine.state === 'running') audioStatus.setState({ unlocked: true });
        });
  unlockEngine = unlock;
  // Only the intro's click creates the context, so the language picker or mute on the card does not
  // start the music early (ADR 0021). Later gestures resume it: iOS can move a running context to
  // "interrupted" (calls, Siri), and a first click the browser refused gets another try. The silent
  // switch mutes Web Audio and cannot be detected; nothing to do there.
  const onGesture = () => {
    if (engine.state !== 'none') void unlock();
  };
  for (const g of GESTURES) window.addEventListener(g, onGesture, { capture: true, passive: true });

  store.subscribe((next, prev) => {
    if (next.settings.muted !== prev.settings.muted) {
      engine.setMuted(next.settings.muted);
      // Muting is silent at once; unmuting answers.
      if (!next.settings.muted) playSfx('toggle');
    }
    if (next.settings.language !== prev.settings.language) playSfx('toggle');
    if (next.session.overlay && !prev.session.overlay) playSfx('open');
    if (next.progress.solved !== prev.progress.solved) {
      for (const id of next.progress.solved)
        if (!prev.progress.solved.includes(id)) engine.addLayer(id);
    }
  });
  // In the open thread a message pops in and typing ticks; otherwise the phone buzzes.
  chat.events.subscribe((e) => {
    if (e.type !== 'delivered') return;
    if (store.getState().session.phoneOpen) playSfx('pop');
    else playSfx('buzz');
  });
  chat.state.subscribe((c, was) => {
    if (c.typing && !was.typing && store.getState().session.phoneOpen) playSfx('typing');
  });
  document.addEventListener('visibilitychange', () =>
    engine.setHidden(document.visibilityState === 'hidden'),
  );
  return engine;
}
