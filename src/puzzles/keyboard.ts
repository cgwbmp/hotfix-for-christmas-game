import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { ARROW_KEYS, nearestTo, nextInDirection, type Box } from '../ui/spatial';
import { focusables } from '../ui/useFocusTrap';

/**
 * Keyboard play for every puzzle (T-080, ADR 0019). The cursor is keyboard focus: arrow keys move
 * it between the board's controls by their place on screen, and Enter or Space clicks the control
 * under it, so a key runs exactly the handler a tap runs (same action, sound and selection).
 * A view adds its own keys (Backspace, 1–4, …) with `usePuzzleKeys`.
 */

/** A view's extra keys. Returns true when it used the key. */
export type PuzzleKeyHandler = (e: KeyboardEvent) => boolean;

export const PuzzleKeysContext = createContext<(handler: PuzzleKeyHandler | null) => void>(
  () => {},
);

/** Registers a view's extra keys with the puzzle shell, for as long as the view is mounted. */
export function usePuzzleKeys(handler: PuzzleKeyHandler): void {
  const register = useContext(PuzzleKeysContext);
  useEffect(() => {
    register(handler);
  });
  useEffect(() => () => register(null), [register]);
}

const isAct = (key: string) => key === 'Enter' || key === ' ';

/** Moves the cursor, and scrolls the board so the whole piece (and its ring) is in view. */
function show(el: HTMLElement | undefined): void {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/**
 * The shell's side: one key handler on the overlay. Keys count only while focus is on the overlay
 * itself or on the board, never in the phone, the corner controls, the reset prompt or on the
 * reset and close buttons, which keep their plain browser behaviour.
 */
export function useBoardCursor(
  root: RefObject<HTMLElement | null>,
  stage: RefObject<HTMLElement | null>,
  enabled: boolean,
  onKeyboard: () => void,
) {
  const viewKeys = useRef<PuzzleKeyHandler | null>(null);
  /** Where the cursor last was, to put it back near there when its control goes away. */
  const last = useRef<Box | null>(null);
  const register = useCallback((h: PuzzleKeyHandler | null) => {
    viewKeys.current = h;
  }, []);

  const nearLast = (): HTMLElement | undefined => {
    const items = stage.current ? focusables([stage.current]) : [];
    const b = last.current;
    if (!b) return items[0];
    return items[nearestTo(b.x + b.w / 2, b.y + b.h / 2, items.map(boxOf))];
  };

  /** After an action: a control that went disabled or away drops focus; catch it nearby. */
  const rehome = () =>
    setTimeout(() => {
      // Lost: on the page or the dialog (Chromium), or left on a control now disabled or gone.
      const a = document.activeElement;
      const lost =
        !a || a === document.body || a === root.current || !a.isConnected || a.matches(':disabled');
      if (lost && last.current) show(nearLast());
    }, 0);

  const move = (dir: (typeof ARROW_KEYS)[string]) => {
    const items = stage.current ? focusables([stage.current]) : [];
    const at = items.indexOf(document.activeElement as HTMLElement);
    // The first press only shows the cursor: on the first piece, or back where it was.
    if (at < 0) return show(nearLast());
    const next = nextInDirection(boxOf(items[at]!), items.map(boxOf), dir);
    show(items[next]);
  };

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (stage.current?.contains(e.target)) last.current = boxOf(e.target);
  };

  /** Capture phase: a held Enter or Space never repeats an action, here or in a view (2.3.1 too). */
  const onKeyDownCapture = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (isAct(e.key) && e.repeat) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handle = (e: KeyboardEvent, target: HTMLElement) => {
    const r = root.current;
    const s = stage.current;
    if (!r || !s) return;
    if (e.key === 'Tab') onKeyboard();
    if (!enabled || r.querySelector('[role="alertdialog"]')) return;
    if (target !== r && !s.contains(target)) return;
    // A view's own handler on the focused control already acted.
    if (e.defaultPrevented) {
      onKeyboard();
      rehome();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (viewKeys.current?.(e)) {
      e.preventDefault();
      onKeyboard();
      rehome();
      return;
    }
    const dir = ARROW_KEYS[e.key];
    if (dir && !e.shiftKey) {
      e.preventDefault();
      onKeyboard();
      move(dir);
      return;
    }
    if (isAct(e.key) && target !== r && target instanceof HTMLButtonElement) {
      e.preventDefault();
      onKeyboard();
      target.click();
      rehome();
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) =>
    handle(e.nativeEvent, e.target as HTMLElement);

  // A tapped button that then went disabled (Run, Replay…) leaves focus on the page itself; keys
  // there count as keys on the overlay, so the keyboard never goes dead in a puzzle.
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    const onPage = (e: KeyboardEvent) => {
      if (e.target === document.body && root.current) latest.current(e, root.current);
    };
    window.addEventListener('keydown', onPage);
    return () => window.removeEventListener('keydown', onPage);
  }, [root]);

  return { register, onFocus, onKeyDown, onKeyDownCapture };
}
