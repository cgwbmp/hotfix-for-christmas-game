import { createStore } from 'zustand/vanilla';
import { STATION_IDS, type StationId } from '../game/stations';

/**
 * `?playtest` mode (T-034), only in builds made with VITE_PLAYTEST=1. Records,
 * on this device only, time spent in each puzzle, wrong attempts and resets, so
 * a tester can copy a summary for the owner. Nothing is sent anywhere.
 */
export const PLAYTEST_MARKER = '__HOTFIX_PLAYTEST__';
const KEY = 'hotfix-xmas/playtest';

export interface PuzzleStats {
  ms: number;
  wrong: number;
  resets: number;
  opens: number;
}

type Stats = Record<StationId, PuzzleStats>;

function empty(): Stats {
  return Object.fromEntries(
    STATION_IDS.map((id) => [id, { ms: 0, wrong: 0, resets: 0, opens: 0 }]),
  ) as Stats;
}

function load(): Stats {
  try {
    return { ...empty(), ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Stats>) };
  } catch {
    return empty();
  }
}

export const playtestStore = createStore<Stats>()(() => load());
playtestStore.subscribe((s) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // In-memory only.
  }
});

const openedAt = new Map<StationId, number>();

function bump(id: StationId, fn: (s: PuzzleStats) => PuzzleStats) {
  playtestStore.setState((all) => ({ ...all, [id]: fn(all[id]) }));
}

export const playtest = {
  opened(id: StationId) {
    openedAt.set(id, performance.now());
    bump(id, (s) => ({ ...s, opens: s.opens + 1 }));
  },
  closed(id: StationId) {
    const at = openedAt.get(id);
    if (at === undefined) return;
    openedAt.delete(id);
    bump(id, (s) => ({ ...s, ms: s.ms + (performance.now() - at) }));
  },
  wrong(id: StationId) {
    bump(id, (s) => ({ ...s, wrong: s.wrong + 1 }));
  },
  reset(id: StationId) {
    bump(id, (s) => ({ ...s, resets: s.resets + 1 }));
  },
  summary(): string {
    const all = playtestStore.getState();
    const lines = STATION_IDS.map((id) => {
      const s = all[id];
      return `${id.padEnd(12)} ${(s.ms / 60000).toFixed(1).padStart(5)} min  wrong ${s.wrong}  resets ${s.resets}  opens ${s.opens}`;
    });
    const total = STATION_IDS.reduce((n, id) => n + all[id].ms, 0);
    return [
      `Hotfix for Christmas — playtest`,
      ...lines,
      `total in puzzles: ${(total / 60000).toFixed(1)} min`,
    ].join('\n');
  },
};

export function playtestEnabled(): boolean {
  return (
    import.meta.env.VITE_PLAYTEST === '1' && new URLSearchParams(location.search).has('playtest')
  );
}
