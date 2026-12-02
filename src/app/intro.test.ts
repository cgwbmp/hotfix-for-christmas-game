import { describe, expect, it } from 'vitest';
import type { Timers } from '../game/chat';
import {
  createIntro,
  GRANTED_MS,
  INTRO_START,
  introStep,
  type IntroEvent,
  type IntroState,
} from './intro';

const run = (events: IntroEvent['type'][], from: IntroState = INTRO_START) =>
  events.reduce((s, type) => introStep(s, { type }), from);

describe('introStep', () => {
  it('starts on the card, not ready', () => {
    expect(INTRO_START).toEqual({ phase: 'card', sceneReady: false, beatOver: false });
  });

  it('a press ticks the box; the card goes after the beat once the forest is ready', () => {
    expect(run(['sceneReady']).phase).toBe('card');
    expect(run(['sceneReady', 'press']).phase).toBe('granted');
    expect(run(['sceneReady', 'press', 'beatOver']).phase).toBe('done');
  });

  it('pressed before the forest is ready: the granted line holds until it is', () => {
    expect(run(['press', 'beatOver'])).toEqual({
      phase: 'granted',
      sceneReady: false,
      beatOver: true,
    });
    expect(run(['press', 'beatOver', 'sceneReady']).phase).toBe('done');
  });

  it('the forest becoming ready mid-beat still waits for the beat', () => {
    expect(run(['press', 'sceneReady']).phase).toBe('granted');
  });

  it('only a press leaves the card', () => {
    expect(run(['beatOver']).phase).toBe('card');
    expect(run(['beatOver', 'sceneReady']).phase).toBe('card');
  });

  it('repeat presses and repeat events change nothing (same object)', () => {
    const granted = run(['press']);
    expect(introStep(granted, { type: 'press' })).toBe(granted);
    const ready = run(['sceneReady']);
    expect(introStep(ready, { type: 'sceneReady' })).toBe(ready);
    const done = run(['press', 'sceneReady', 'beatOver']);
    for (const type of ['press', 'sceneReady', 'beatOver'] as const)
      expect(introStep(done, { type })).toBe(done);
  });
});

/** Manual clock, as in src/game/chat.test.ts. */
function fakeTimers() {
  let now = 0;
  const pending: { at: number; fn: () => void }[] = [];
  const timers: Timers = {
    setTimeout(fn, ms) {
      pending.push({ at: now + ms, fn });
      return pending.length;
    },
    clearTimeout() {},
  };
  const advance = (ms: number) => {
    now += ms;
    for (const p of pending.splice(0).sort((a, b) => a.at - b.at)) {
      if (p.at <= now) p.fn();
      else pending.push(p);
    }
  };
  return { timers, advance };
}

function setup() {
  const { timers, advance } = fakeTimers();
  const intro = createIntro(timers);
  const calls: string[] = [];
  intro.install({ onPress: () => calls.push('press'), onStart: () => calls.push('start') });
  return { intro, advance, calls };
}

describe('createIntro', () => {
  it('runs onPress inside the press itself (the gesture), and onStart after the beat', () => {
    const { intro, advance, calls } = setup();
    intro.sceneReady();
    intro.press();
    expect(calls).toEqual(['press']);
    expect(intro.store.getState().phase).toBe('granted');
    advance(GRANTED_MS - 1);
    expect(calls).toEqual(['press']);
    advance(1);
    expect(calls).toEqual(['press', 'start']);
    expect(intro.store.getState().phase).toBe('done');
  });

  it('nothing starts before the press, however long the card waits', () => {
    const { intro, advance, calls } = setup();
    intro.sceneReady();
    advance(60_000);
    expect(calls).toEqual([]);
    expect(intro.store.getState().phase).toBe('card');
  });

  it('waits for the forest when pressed early, then starts once', () => {
    const { intro, advance, calls } = setup();
    intro.press();
    advance(5_000);
    expect(calls).toEqual(['press']);
    expect(intro.store.getState().phase).toBe('granted');
    intro.sceneReady();
    expect(calls).toEqual(['press', 'start']);
  });

  it('a double click or held Enter presses once and starts once', () => {
    const { intro, advance, calls } = setup();
    intro.sceneReady();
    intro.press();
    intro.press();
    advance(GRANTED_MS / 2);
    intro.press();
    advance(GRANTED_MS);
    intro.press();
    intro.sceneReady();
    expect(calls).toEqual(['press', 'start']);
  });
});
