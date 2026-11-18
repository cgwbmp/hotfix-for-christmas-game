import { createStore } from 'zustand/vanilla';
import type { Chat } from '../game/chat';
import type { ScriptMessage } from '../game/script';
import type { GameStore } from '../game/store';
import { translate } from '../i18n/translate';
import { resolveLanguage } from '../i18n/useT';
import { previewDurationMs } from './previewTiming';

export interface PreviewState {
  /** The one preview bubble on screen, if any (never more than one). */
  current: ScriptMessage | null;
  /** Increments on every new message, to trigger the buzz animation. */
  buzz: number;
  /** Delivered-message count when the thread was last open. */
  readCount: number;
}

/** Queues preview bubbles and tracks unread messages (T-015). */
export function createPreviews(chat: Chat, store: GameStore) {
  const previews = createStore<PreviewState>()(() => ({
    current: null,
    buzz: 0,
    readCount: store.getState().chat.delivered.length,
  }));
  const queue: ScriptMessage[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const showNext = () => {
    timer = null;
    const next = queue.shift() ?? null;
    previews.setState({ current: next });
    if (!next) return;
    const lang = resolveLanguage(store.getState().settings.language);
    timer = setTimeout(showNext, previewDurationMs(translate(lang, next.textKey)));
  };

  chat.events.subscribe((e) => {
    previews.setState((s) => ({ buzz: s.buzz + 1 }));
    if (store.getState().session.phoneOpen) return;
    // A puzzle's goal is what the player needs right now: it jumps the queue.
    if (e.message.id.startsWith('goal.')) {
      queue.unshift(e.message);
      if (timer) clearTimeout(timer);
      showNext();
      return;
    }
    queue.push(e.message);
    if (!previews.getState().current) showNext();
  });

  store.subscribe((s, prev) => {
    if (s.session.phoneOpen) {
      if (!prev.session.phoneOpen || s.chat.delivered !== prev.chat.delivered) {
        queue.length = 0;
        if (timer) clearTimeout(timer);
        timer = null;
        previews.setState({ current: null, readCount: s.chat.delivered.length });
      }
    } else if (s.chat.delivered.length < previews.getState().readCount) {
      // Save reset.
      previews.setState({ readCount: s.chat.delivered.length });
    }
  });

  return previews;
}
