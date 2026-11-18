import { describe, expect, it } from 'vitest';
import { createChat, type Timers } from './chat';
import { STATION_IDS } from './stations';
import { createGameStore } from './store';

/** Manual clock: tests advance time explicitly. */
function fakeTimers() {
  let now = 0;
  let seq = 0;
  const pending = new Map<number, { at: number; fn: () => void }>();
  const timers: Timers = {
    setTimeout(fn, ms) {
      const id = ++seq;
      pending.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(h) {
      pending.delete(h as number);
    },
  };
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const next = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      pending.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = end;
  };
  return { timers, advance };
}

function setup(storage: Parameters<typeof createGameStore>[0] = { storage: null }) {
  const store = createGameStore(storage);
  const { timers, advance } = fakeTimers();
  const chat = createChat(store, timers);
  const delivered: string[] = [];
  chat.events.subscribe((e) => e.type === 'delivered' && delivered.push(e.message.id));
  store.getState().dispatch({ type: 'booted' });
  chat.start();
  return { store, chat, advance, delivered };
}

describe('chat scheduler', () => {
  it('plays the cold open in order, with typing before each text line', () => {
    const { chat, advance, delivered } = setup();
    chat.playColdOpen();
    expect(chat.state.getState().typing).toBeNull(); // system line first, no typing
    advance(600);
    expect(delivered).toEqual(['coldOpen.added']);
    expect(chat.state.getState().typing).toBe('santa');
    advance(60_000);
    expect(delivered).toEqual([
      'coldOpen.added',
      'coldOpen.santa',
      'coldOpen.pip',
      'coldOpen.snowall',
      'coldOpen.pipHint',
    ]);
    expect(chat.state.getState().typing).toBeNull();
  });

  it('delivers the fragment then Snowall on a solve, plus the first-solve gag', () => {
    const { store, advance, delivered } = setup();
    store.getState().dispatch({ type: 'coldOpenDone' });
    store.getState().dispatch({ type: 'stationSolved', id: 'comms' });
    advance(60_000);
    expect(delivered).toEqual(['fragment.comms', 'react.comms', 'gag.pipName', 'gag.snowallName']);
    expect(store.getState().progress.fragments).toEqual(['fragment.comms']);
  });

  it('plays the goal once, then only re-previews it', () => {
    const { chat, advance, delivered } = setup();
    const previews: string[] = [];
    chat.events.subscribe((e) => e.type === 'preview' && previews.push(e.message.id));
    chat.playGoal('engine');
    advance(5000);
    chat.playGoal('engine');
    advance(5000);
    expect(delivered).toEqual(['goal.engine']);
    expect(previews).toEqual(['goal.engine']);
  });

  it('runs the finale chat and then moves to the approve step', () => {
    const { store, chat, advance } = setup();
    const s = store.getState();
    s.dispatch({ type: 'coldOpenDone' });
    for (const id of STATION_IDS) s.dispatch({ type: 'stationSolved', id });
    expect(store.getState().flow).toBe('finaleChat');
    chat.playFinale();
    advance(120_000);
    expect(store.getState().flow).toBe('approveFix');
    expect(store.getState().chat.delivered).toContain('finale.pipFix');
  });

  it('a reload delivers what progress implies, silently, and resumes an unfinished finale', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    const first = setup({ storage });
    const s = first.store.getState();
    s.dispatch({ type: 'coldOpenDone' });
    for (const id of STATION_IDS) s.dispatch({ type: 'stationSolved', id });
    // Reload immediately: no chat timers ran, and the finale has not played.
    first.store.getState().flush();
    const second = setup({ storage });
    const d = second.store.getState().chat.delivered;
    expect(d).toContain('coldOpen.pipHint');
    for (const id of STATION_IDS) expect(d).toContain(`fragment.${id}`);
    expect(d).toContain('unlock.pip');
    expect(d).not.toContain('finale.pipFix');
    expect(second.store.getState().flow).toBe('finaleChat');
    expect(second.delivered).toEqual([]); // silent
    second.advance(120_000);
    expect(second.store.getState().flow).toBe('approveFix');
  });

  it('speed multiplier shortens waits', () => {
    const { chat, advance, delivered } = setup();
    chat.setSpeed(10);
    chat.playColdOpen();
    advance(1000);
    expect(delivered.length).toBe(5);
  });
});
