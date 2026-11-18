import { createStore } from 'zustand/vanilla';
import { createEventBus, type EventBus } from './events';
import { allEightSolved, STATION_IDS, type StationId } from './stations';
import {
  blockFor,
  type ScriptBlock,
  type ScriptMessage,
  type Sender,
  type Trigger,
} from './script';
import type { GameStore, GameEvent } from './store';

export type ChatEvent =
  | { type: 'delivered'; message: ScriptMessage }
  /** Show a preview bubble again for an already delivered message (e.g. a puzzle's goal on reopen). */
  | { type: 'preview'; message: ScriptMessage };

export interface ChatState {
  /** Who is "typing" right now, if anyone. */
  typing: Sender | null;
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const realTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
};

interface Job {
  message: ScriptMessage | null;
  /** Runs after the message is delivered (or alone, when message is null). */
  after?: () => void;
}

/**
 * Plays the script (T-016) into the phone (T-015): one message at a time, with a
 * typing pause before each. Delivery is idempotent; a reload delivers whatever
 * saved progress implies but the history is missing.
 */
export function createChat(
  store: GameStore & { bus: EventBus<GameEvent> },
  timers: Timers = realTimers,
) {
  const state = createStore<ChatState>()(() => ({ typing: null }));
  const events = createEventBus<ChatEvent>();
  const queue: Job[] = [];
  let busy = false;
  let handle: unknown = null;
  let speed = 1;

  const delivered = (id: string) => store.getState().chat.delivered.includes(id);

  const deliver = (m: ScriptMessage) => {
    if (delivered(m.id)) return;
    const s = store.getState();
    s.deliverMessage(m.id);
    if (m.kind === 'fragment') s.addFragment(m.id);
    events.emit({ type: 'delivered', message: m });
  };

  const pump = () => {
    if (busy) return;
    const job = queue.shift();
    if (!job) return;
    const m = job.message;
    if (!m || delivered(m.id)) {
      job.after?.();
      pump();
      return;
    }
    busy = true;
    if (m.kind === 'text') state.setState({ typing: m.sender });
    handle = timers.setTimeout(() => {
      handle = null;
      state.setState({ typing: null });
      deliver(m);
      busy = false;
      job.after?.();
      pump();
    }, m.delayMs / speed);
  };

  const play = (block: ScriptBlock | undefined, after?: () => void) => {
    const messages = block?.messages ?? [];
    messages.forEach((m, i) =>
      queue.push({ message: m, after: i === messages.length - 1 ? after : undefined }),
    );
    if (messages.length === 0 && after) queue.push({ message: null, after });
    pump();
  };

  const find = (match: (t: Trigger) => boolean) => blockFor(match);
  const solvedBlock = (id: StationId) => find((t) => t.type === 'solved' && t.station === id);
  const countBlock = (n: number) => find((t) => t.type === 'solvedCount' && t.count === n);

  /** Messages the saved progress implies, delivered instantly and silently. */
  const reconcile = () => {
    const s = store.getState();
    const { solved, coldOpenDone, fixApproved } = s.progress;
    const instant = (block: ScriptBlock | undefined) => {
      for (const m of block?.messages ?? []) if (!delivered(m.id)) s.deliverMessage(m.id);
      for (const m of block?.messages ?? []) if (m.kind === 'fragment') s.addFragment(m.id);
    };
    if (coldOpenDone || solved.length > 0) instant(find((t) => t.type === 'coldOpen'));
    for (const id of STATION_IDS) {
      if (solved.includes(id)) {
        instant(find((t) => t.type === 'goal' && t.station === id));
        instant(solvedBlock(id));
      }
    }
    for (let n = 1; n <= solved.length; n++) instant(countBlock(n));
    if (allEightSolved(solved)) instant(find((t) => t.type === 'allEightSolved'));
    if (fixApproved) {
      instant(find((t) => t.type === 'finale'));
      instant(find((t) => t.type === 'fixApproved'));
    }
  };

  const onGameEvent = ({ event }: GameEvent) => {
    switch (event.type) {
      case 'stationSolved': {
        play(solvedBlock(event.id));
        play(countBlock(store.getState().progress.solved.length));
        break;
      }
      case 'allEightSolved':
        play(find((t) => t.type === 'allEightSolved'));
        break;
      case 'fixApproved':
        play(find((t) => t.type === 'fixApproved'));
        break;
      default:
        break;
    }
  };

  let unsubscribe: (() => void) | null = null;

  const chat = {
    state,
    events,
    /** Call once after `booted`. */
    start() {
      reconcile();
      unsubscribe = store.bus.subscribe(onGameEvent);
      if (store.getState().flow === 'finaleChat') chat.playFinale();
    },
    stop() {
      unsubscribe?.();
      if (handle !== null) timers.clearTimeout(handle);
      queue.length = 0;
      busy = false;
      state.setState({ typing: null });
    },
    playColdOpen(after?: () => void) {
      play(
        find((t) => t.type === 'coldOpen'),
        after,
      );
    },
    /** The finale chat; when it has played, the flow moves to the approve step. */
    playFinale() {
      play(
        find((t) => t.type === 'finale'),
        () => store.getState().dispatch({ type: 'finaleChatDone' }),
      );
    },
    /** Pip's goal line when a puzzle opens: delivered once, previewed again on later opens. */
    playGoal(station: StationId) {
      const block = find((t) => t.type === 'goal' && t.station === station);
      const m = block?.messages[0];
      if (!m) return;
      if (delivered(m.id)) events.emit({ type: 'preview', message: m });
      else play(block);
    },
    setSpeed(multiplier: number) {
      speed = Math.max(0.1, multiplier);
    },
    idle: () => !busy && queue.length === 0,
  };
  return chat;
}

export type Chat = ReturnType<typeof createChat>;
