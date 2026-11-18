import { describe, expect, it } from 'vitest';
import type { GameEvent } from './store';
import { createGameStore } from './store';
import { STATION_IDS } from './stations';

const EIGHT = STATION_IDS.filter((id) => id !== 'navigation');

function boot() {
  const store = createGameStore({ storage: null });
  const events: GameEvent[] = [];
  store.bus.subscribe((e) => events.push(e));
  store.getState().dispatch({ type: 'booted' });
  return { store, events, dispatch: store.getState().dispatch };
}

describe('store flow dispatch', () => {
  it('plays the whole story in order', () => {
    const { store, dispatch, events } = boot();
    expect(store.getState().flow).toBe('coldOpen');
    dispatch({ type: 'coldOpenDone' });
    expect(store.getState().progress.coldOpenDone).toBe(true);
    for (const id of EIGHT) dispatch({ type: 'stationSolved', id });
    expect(store.getState().flow).toBe('navigationUnlocked');
    expect(events.some((e) => e.event.type === 'allEightSolved')).toBe(true);
    dispatch({ type: 'stationSolved', id: 'navigation' });
    expect(store.getState().flow).toBe('finaleChat');
    expect(events.some((e) => e.event.type === 'navigationSolved')).toBe(true);
    dispatch({ type: 'finaleChatDone' });
    dispatch({ type: 'fixApproved' });
    expect(store.getState().progress.fixApproved).toBe(true);
    dispatch({ type: 'cutsceneDone' });
    expect(store.getState().flow).toBe('ended');
    expect(store.getState().progress.ended).toBe(true);
  });

  it('accepts solves in any order', () => {
    for (const order of [
      EIGHT,
      [...EIGHT].reverse(),
      [EIGHT[3], EIGHT[0], EIGHT[7], EIGHT[1], EIGHT[6], EIGHT[2], EIGHT[5], EIGHT[4]],
    ]) {
      const { store, dispatch } = boot();
      dispatch({ type: 'coldOpenDone' });
      order.forEach((id, i) => {
        dispatch({ type: 'stationSolved', id: id! });
        expect(store.getState().flow).toBe(i === 7 ? 'navigationUnlocked' : 'explore');
      });
    }
  });

  it('cannot solve navigation before the other eight', () => {
    const { store, dispatch, events } = boot();
    dispatch({ type: 'coldOpenDone' });
    dispatch({ type: 'stationSolved', id: 'engine' });
    const before = events.length;
    dispatch({ type: 'stationSolved', id: 'navigation' });
    expect(store.getState().progress.solved).toEqual(['engine']);
    expect(store.getState().flow).toBe('explore');
    expect(events).toHaveLength(before);
  });

  it('does not approve the fix outside the approve step', () => {
    const { store, dispatch } = boot();
    dispatch({ type: 'fixApproved' });
    expect(store.getState().progress.fixApproved).toBe(false);
  });

  it('resetSave returns to the cold open', () => {
    const { store, dispatch } = boot();
    dispatch({ type: 'coldOpenDone' });
    dispatch({ type: 'stationSolved', id: 'engine' });
    store.getState().resetSave();
    expect(store.getState().flow).toBe('coldOpen');
  });
});

describe('bus only carries events that applied', () => {
  it('drops repeats and out-of-state events', () => {
    const { dispatch, events } = boot();
    const count = () => events.length;
    const n0 = count();
    dispatch({ type: 'fixApproved' });
    dispatch({ type: 'finaleChatDone' });
    dispatch({ type: 'cutsceneDone' });
    dispatch({ type: 'booted' });
    dispatch({ type: 'stationSolved', id: 'engine' }); // still in coldOpen
    expect(count()).toBe(n0);

    dispatch({ type: 'coldOpenDone' });
    dispatch({ type: 'coldOpenDone' });
    expect(count()).toBe(n0 + 1);

    dispatch({ type: 'stationSolved', id: 'engine' });
    dispatch({ type: 'stationSolved', id: 'engine' });
    expect(events.filter((e) => e.event.type === 'stationSolved')).toHaveLength(1);
  });

  it('does not mark a station solved during the cold open', () => {
    const { store, dispatch } = boot();
    dispatch({ type: 'stationSolved', id: 'engine' });
    expect(store.getState().progress.solved).toEqual([]);
  });

  it('emits allEightSolved and navigationSolved exactly once', () => {
    const { dispatch, events } = boot();
    dispatch({ type: 'coldOpenDone' });
    for (const id of STATION_IDS) dispatch({ type: 'stationSolved', id });
    for (const id of STATION_IDS) dispatch({ type: 'stationSolved', id });
    expect(events.filter((e) => e.event.type === 'allEightSolved')).toHaveLength(1);
    expect(events.filter((e) => e.event.type === 'navigationSolved')).toHaveLength(1);
  });
});
