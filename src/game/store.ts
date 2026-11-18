import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Language } from '../i18n/languages';
import {
  emptySave,
  getBrowserStorage,
  loadSave,
  writeSave,
  type KeyValueStorage,
  type LoadStatus,
  type SaveData,
} from './save';
import { createEventBus, type EventBus } from './events';
import {
  canEnterStations,
  deriveFlowState,
  transition,
  type FlowEvent,
  type FlowState,
} from './flow';
import type { StationId } from './stationIds';
import { allEightSolved, isStationAvailable } from './stations';

/** What subscribers (phone, script, audio) receive for every dispatched flow event. */
export interface GameEvent {
  event: FlowEvent;
  from: FlowState;
  to: FlowState;
}

/** Non-persistent state. A returning player always starts beside the sleigh. */
export interface SessionState {
  /** Which overlay has input focus; world input is ignored while it is set. */
  overlay: { kind: 'puzzle'; station: StationId } | { kind: 'approve' } | null;
  /** The phone thread is open (it can also open over a puzzle). */
  phoneOpen: boolean;
  /** True when saves cannot be written (private mode, quota, blocked storage). */
  storageUnavailable: boolean;
  loadStatus: LoadStatus;
}

export interface GameActions {
  /** The one entry point for story events: applies progress effects, moves the flow, notifies the bus. */
  dispatch(event: FlowEvent): void;
  /** Debug only: jump the flow without progress effects. */
  debugSetFlow(state: FlowState): void;
  markSolved(id: StationId): void;
  /** Debug only. */
  markUnsolved(id: StationId): void;
  addFragment(id: string): void;
  setPuzzleState(id: StationId, state: unknown): void;
  clearPuzzleState(id: StationId): void;
  setLanguage(language: Language): void;
  setMuted(muted: boolean): void;
  deliverMessage(id: string): void;
  setColdOpenDone(): void;
  setFixApproved(): void;
  setEnded(): void;
  setOverlay(overlay: SessionState['overlay']): void;
  setPhoneOpen(open: boolean): void;
  /** Clears all saved progress and settings except language and mute. */
  resetSave(): void;
  /** Writes pending changes now. */
  flush(): void;
}

export type GameState = SaveData & { flow: FlowState; session: SessionState } & GameActions;
/** The store plus its event bus (every applied flow event is published there). */
export type GameStore = StoreApi<GameState> & { bus: EventBus<GameEvent> };

export interface GameStoreOptions {
  storage?: KeyValueStorage | null;
  /** Debounce for routine writes. Solves are written immediately. */
  writeDelayMs?: number;
  bus?: EventBus<GameEvent>;
}

function pickSave(state: GameState): SaveData {
  return {
    progress: state.progress,
    puzzles: state.puzzles,
    settings: state.settings,
    chat: state.chat,
  };
}

export function createGameStore(options: GameStoreOptions = {}): GameStore {
  const bus = options.bus ?? createEventBus<GameEvent>();
  const storage = options.storage === undefined ? getBrowserStorage() : options.storage;
  const writeDelayMs = options.writeDelayMs ?? 400;
  const loaded = loadSave(storage);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastWritten: SaveData | null = loaded.data;

  const store = createStore<GameState>()((set, get) => {
    const persistNow = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      const data = pickSave(get());
      if (sameSave(data, lastWritten)) return;
      const ok = writeSave(storage, data);
      lastWritten = data;
      if (ok === get().session.storageUnavailable) {
        set({ session: { ...get().session, storageUnavailable: !ok } });
      }
    };
    const schedule = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(persistNow, writeDelayMs);
    };
    const update = (fn: (s: GameState) => Partial<SaveData>, immediate = false) => {
      set((s) => fn(s));
      if (immediate) persistNow();
      else schedule();
    };

    const emit = (event: FlowEvent, from: FlowState, to: FlowState) => {
      if (to !== from) set({ flow: to });
      bus.emit({ event, from, to });
    };

    return {
      ...loaded.data,
      flow: 'boot',
      dispatch: (event) => {
        const s = get();
        const from = s.flow;
        if (event.type === 'stationSolved') {
          // Applies once, only while exploring, only to an available unsolved station.
          if (!canEnterStations(from)) return;
          if (s.progress.solved.includes(event.id)) return;
          if (!isStationAvailable(event.id, s.progress.solved)) return;
          const before = s.progress.solved;
          s.markSolved(event.id);
          const after = get().progress.solved;
          emit(event, from, transition(from, event, get().progress));
          // Derived milestones, so subscribers need not recount solves.
          if (event.id === 'navigation') {
            bus.emit({ event: { type: 'navigationSolved' }, from: get().flow, to: get().flow });
          } else if (!allEightSolved(before) && allEightSolved(after)) {
            bus.emit({ event: { type: 'allEightSolved' }, from: get().flow, to: get().flow });
          }
          return;
        }
        // Every other event is a pure state change: dropped unless it moves the flow.
        const to = transition(from, event, s.progress);
        if (to === from) return;
        if (event.type === 'coldOpenDone') s.setColdOpenDone();
        if (event.type === 'fixApproved') s.setFixApproved();
        if (event.type === 'cutsceneDone') s.setEnded();
        emit(event, from, to);
      },
      debugSetFlow: (flow) => set({ flow }),
      session: {
        overlay: null,
        phoneOpen: false,
        storageUnavailable: loaded.status === 'unavailable',
        loadStatus: loaded.status,
      },

      markSolved: (id) =>
        update(
          (s) =>
            s.progress.solved.includes(id)
              ? {}
              : { progress: { ...s.progress, solved: [...s.progress.solved, id] } },
          true,
        ),
      markUnsolved: (id) =>
        update(
          (s) => ({
            progress: { ...s.progress, solved: s.progress.solved.filter((x) => x !== id) },
          }),
          true,
        ),
      addFragment: (id) =>
        update((s) =>
          s.progress.fragments.includes(id)
            ? {}
            : { progress: { ...s.progress, fragments: [...s.progress.fragments, id] } },
        ),
      setPuzzleState: (id, state) => update((s) => ({ puzzles: { ...s.puzzles, [id]: state } })),
      clearPuzzleState: (id) =>
        update((s) => {
          const puzzles = { ...s.puzzles };
          delete puzzles[id];
          return { puzzles };
        }),
      setLanguage: (language) => update((s) => ({ settings: { ...s.settings, language } }), true),
      setMuted: (muted) => update((s) => ({ settings: { ...s.settings, muted } }), true),
      deliverMessage: (id) =>
        update((s) =>
          s.chat.delivered.includes(id) ? {} : { chat: { delivered: [...s.chat.delivered, id] } },
        ),
      setColdOpenDone: () =>
        update((s) => ({ progress: { ...s.progress, coldOpenDone: true } }), true),
      setFixApproved: () =>
        update((s) => ({ progress: { ...s.progress, fixApproved: true } }), true),
      setEnded: () => update((s) => ({ progress: { ...s.progress, ended: true } }), true),
      setOverlay: (overlay) => set((s) => ({ session: { ...s.session, overlay } })),
      setPhoneOpen: (phoneOpen) => set((s) => ({ session: { ...s.session, phoneOpen } })),
      resetSave: () => {
        update((s) => {
          const fresh = emptySave();
          return { ...fresh, settings: s.settings };
        }, true);
        set({ flow: deriveFlowState(get().progress) });
      },
      flush: persistNow,
    };
  });
  return Object.assign(store, { bus });
}

function sameSave(a: SaveData, b: SaveData | null): boolean {
  return (
    b !== null &&
    a.progress === b.progress &&
    a.puzzles === b.puzzles &&
    a.settings === b.settings &&
    a.chat === b.chat
  );
}
