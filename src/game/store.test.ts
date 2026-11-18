import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, type KeyValueStorage } from './save';
import { createGameStore } from './store';

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  writes = 0;
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.writes++;
    this.map.set(key, value);
  }
}

describe('game store', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('debounces routine writes', () => {
    const storage = new MemoryStorage();
    const store = createGameStore({ storage, writeDelayMs: 400 });
    for (let i = 0; i < 20; i++) store.getState().setPuzzleState('engine', { step: i });
    expect(storage.writes).toBe(0);
    vi.advanceTimersByTime(400);
    expect(storage.writes).toBe(1);
  });

  it('writes immediately on solve', () => {
    const storage = new MemoryStorage();
    const store = createGameStore({ storage });
    store.getState().markSolved('comms');
    expect(storage.writes).toBe(1);
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? '{}').data.progress.solved).toEqual(['comms']);
  });

  it('restores a partial puzzle state after a "reload"', () => {
    const storage = new MemoryStorage();
    const first = createGameStore({ storage });
    first.getState().setPuzzleState('route', { path: [0, 1, 5] });
    vi.runAllTimers();

    const second = createGameStore({ storage });
    expect(second.getState().puzzles.route).toEqual({ path: [0, 1, 5] });
    expect(second.getState().session.overlay).toBeNull();
    expect(second.getState().session.loadStatus).toBe('loaded');
  });

  it('runs in memory when storage throws', () => {
    const storage: KeyValueStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const store = createGameStore({ storage });
    expect(store.getState().session.storageUnavailable).toBe(true);
    expect(() => store.getState().markSolved('engine')).not.toThrow();
    expect(store.getState().progress.solved).toEqual(['engine']);
  });

  it('flags storage as unavailable when writes start failing', () => {
    const storage = new MemoryStorage();
    const store = createGameStore({ storage });
    storage.setItem = () => {
      throw new Error('quota');
    };
    store.getState().markSolved('engine');
    expect(store.getState().session.storageUnavailable).toBe(true);
  });

  it('resetSave clears progress but keeps settings', () => {
    const storage = new MemoryStorage();
    const store = createGameStore({ storage });
    store.getState().setLanguage('ru');
    store.getState().markSolved('engine');
    store.getState().setPuzzleState('comms', { guesses: [] });
    store.getState().resetSave();
    const s = store.getState();
    expect(s.progress.solved).toEqual([]);
    expect(s.puzzles).toEqual({});
    expect(s.settings.language).toBe('ru');
  });

  it('does not duplicate solves, fragments or messages', () => {
    const store = createGameStore({ storage: null });
    const s = store.getState();
    s.markSolved('engine');
    s.markSolved('engine');
    s.addFragment('f1');
    s.addFragment('f1');
    s.deliverMessage('m1');
    s.deliverMessage('m1');
    const after = store.getState();
    expect(after.progress.solved).toEqual(['engine']);
    expect(after.progress.fragments).toEqual(['f1']);
    expect(after.chat.delivered).toEqual(['m1']);
  });
});
