import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChat } from '../game/chat';
import { createGameStore } from '../game/store';
import { COLD_OPEN_CLOSE } from '../world/cameraPath';
import { cameraStore, COLD_OPEN_ZOOM } from '../world/cameraState';
import { worldFx } from '../world/fx';
import { isWorldInputEnabled, setWorldInputEnabled } from '../world/input';
import { coldOpenStore, prepareColdOpen } from './coldOpen';

function setup(delivered: string[] = []) {
  const store = createGameStore({ storage: null });
  for (const id of delivered) store.getState().deliverMessage(id);
  store.getState().dispatch({ type: 'booted' });
  const chat = createChat(store);
  const lines: string[] = [];
  chat.events.subscribe((e) => e.type === 'delivered' && lines.push(e.message.id));
  chat.start();
  return { store, chat, lines };
}

afterEach(() => {
  vi.useRealTimers();
  setWorldInputEnabled(true);
  worldFx.buzzAt = null;
  coldOpenStore.setState({ moveHint: false });
  cameraStore.setState({ shot: null, zoom: 1 });
});

describe('prepareColdOpen (T-091: the beat waits for the intro card)', () => {
  it('at boot: the camera is close on Mary and walking is locked, but no line or buzz yet', () => {
    vi.useFakeTimers();
    const { store, chat, lines } = setup();
    prepareColdOpen(store, chat);
    expect(cameraStore.getState().zoom).toBe(COLD_OPEN_ZOOM);
    expect(cameraStore.getState().shot?.path).toBe(COLD_OPEN_CLOSE);
    expect(isWorldInputEnabled()).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(lines).toEqual([]);
    expect(worldFx.buzzAt).toBeNull();
    expect(store.getState().session.phoneOpen).toBe(false);
  });

  it('played after the click: the first line buzzes Mary and opens the chat', () => {
    vi.useFakeTimers();
    const { store, chat, lines } = setup();
    const play = prepareColdOpen(store, chat);
    play();
    play(); // once only
    vi.advanceTimersByTime(600);
    expect(lines).toEqual(['coldOpen.added']);
    expect(worldFx.buzzAt).not.toBeNull();
    expect(store.getState().session.phoneOpen).toBe(true);
  });

  it('a first step before the click still ends the cold open and unlocks walking', () => {
    const { store, chat } = setup();
    const play = prepareColdOpen(store, chat);
    store.getState().dispatch({ type: 'coldOpenDone' });
    expect(cameraStore.getState().zoom).toBe(1);
    expect(isWorldInputEnabled()).toBe(true);
    play();
    expect(chat.idle()).toBe(true);
  });

  it('reloaded after the pull-out line: play view at boot, the move hint after the click', () => {
    const { store, chat } = setup(['coldOpen.added', 'coldOpen.santa', 'coldOpen.snowall']);
    const play = prepareColdOpen(store, chat);
    expect(cameraStore.getState().zoom).toBe(1);
    expect(isWorldInputEnabled()).toBe(true);
    expect(coldOpenStore.getState().moveHint).toBe(false);
    play();
    expect(coldOpenStore.getState().moveHint).toBe(true);
  });

  it('a returning player has no cold open to prepare', () => {
    const { store, chat, lines } = setup();
    store.getState().dispatch({ type: 'coldOpenDone' });
    prepareColdOpen(store, chat)();
    expect(lines).toEqual([]);
    expect(isWorldInputEnabled()).toBe(true);
  });
});
