import { createStore } from 'zustand/vanilla';
import type { Timers } from '../game/chat';

/**
 * The intro card (T-091, ADR 0021): Snowall's "I'm not Santa" check. Its click is the gesture that
 * lets sound play, so it shows on every page load; the story (cold open, or play for a returning
 * player) starts after it.
 *
 * - `card`: the card waits for the click.
 * - `granted`: the box is ticked and "Access granted. Probably." shows for a short beat.
 * - `done`: the beat is over and the forest has drawn; the card goes and the story starts.
 */
export type IntroPhase = 'card' | 'granted' | 'done';

export interface IntroState {
  phase: IntroPhase;
  /** The forest is ready: every model in, every shader compiled (`sceneReady`, ADR 0027). */
  sceneReady: boolean;
  /** The granted line has been on screen for its beat. */
  beatOver: boolean;
}

export type IntroEvent = { type: 'press' } | { type: 'sceneReady' } | { type: 'beatOver' };

/** How long "Access granted. Probably." holds before the card goes (if the forest is ready). */
export const GRANTED_MS = 1000;

export const INTRO_START: IntroState = { phase: 'card', sceneReady: false, beatOver: false };

/**
 * Pure transition. A second press (double click, held Enter) changes nothing, and so does any
 * event after `done`. Returns the same object when nothing changes.
 */
export function introStep(s: IntroState, e: IntroEvent): IntroState {
  if (s.phase === 'done') return s;
  let next = s;
  switch (e.type) {
    case 'press':
      if (s.phase !== 'card') return s;
      next = { ...s, phase: 'granted' };
      break;
    case 'sceneReady':
      if (s.sceneReady) return s;
      next = { ...s, sceneReady: true };
      break;
    case 'beatOver':
      if (s.phase !== 'granted' || s.beatOver) return s;
      next = { ...s, beatOver: true };
      break;
  }
  return next.phase === 'granted' && next.beatOver && next.sceneReady
    ? { ...next, phase: 'done' }
    : next;
}

export interface IntroHooks {
  /** Runs inside the click's own handler, so it may unlock audio there (browsers require it). */
  onPress(): void;
  /** Runs once, when the card goes: start the story. */
  onStart(): void;
}

const realTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
};

export function createIntro(timers: Timers = realTimers) {
  const store = createStore<IntroState>()(() => INTRO_START);
  let hooks: IntroHooks = { onPress: () => {}, onStart: () => {} };
  const send = (e: IntroEvent) => {
    const was = store.getState();
    const next = introStep(was, e);
    if (next === was) return;
    store.setState(next, true);
    if (was.phase === 'card' && next.phase !== 'card') {
      hooks.onPress();
      timers.setTimeout(() => send({ type: 'beatOver' }), GRANTED_MS);
    }
    if (next.phase === 'done') hooks.onStart();
  };
  return {
    store,
    /** The "I'm not Santa" button (and the dev and e2e hook `startIntro`). */
    press: () => send({ type: 'press' }),
    sceneReady: () => send({ type: 'sceneReady' }),
    /** Called once at boot (main.tsx), before the card can be pressed. */
    install(h: IntroHooks) {
      hooks = h;
    },
  };
}

export type Intro = ReturnType<typeof createIntro>;

/** The app's intro; wired in main.tsx. */
export const intro = createIntro();
