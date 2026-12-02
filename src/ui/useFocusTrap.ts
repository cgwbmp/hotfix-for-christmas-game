import { useEffect, useRef, type RefObject } from 'react';
import { cycle } from './spatial';

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** What Tab visits inside these elements, in document order. */
export function focusables(scope: readonly Element[]): HTMLElement[] {
  return [...scope]
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .flatMap((el) => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)])
    .filter((el, i, all) => all.indexOf(el) === i && !el.closest('[hidden], [inert]'));
}

/**
 * Where Tab may go while an overlay is open: the overlay, plus the phone and the language and
 * sound controls, which stay usable over every overlay (SPEC). A prompt inside the overlay
 * (`role="alertdialog"`, such as "reset this puzzle?") narrows it to that prompt.
 */
export function trapScope(root: HTMLElement): HTMLElement[] {
  const prompt = root.querySelector<HTMLElement>('[role="alertdialog"]');
  if (prompt) return [prompt];
  return [root, ...document.querySelectorAll<HTMLElement>('.phone, .corner-controls')];
}

interface TrapOptions {
  /** Esc closes the overlay (or its prompt). */
  onEscape?: () => void;
}

/**
 * Keeps keyboard focus in an open overlay (T-080): Tab and Shift+Tab cycle through its controls,
 * Esc calls `onEscape`, and on close focus goes back to whatever opened it, if that is still on
 * screen. Focus that started on the page itself stays there, so Enter at a door keeps working.
 */
export function useFocusTrap(
  root: RefObject<HTMLElement | null>,
  active: boolean,
  options: TrapOptions = {},
): void {
  const onEscape = useRef(options.onEscape);
  useEffect(() => {
    onEscape.current = options.onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const opener = document.activeElement;
    const overlay = root.current;
    const onKey = (e: KeyboardEvent) => {
      const el = root.current;
      if (!el) return;
      if (e.key === 'Escape') {
        onEscape.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = focusables(trapScope(el));
      const next =
        list[cycle(list.length, list.indexOf(document.activeElement as HTMLElement), e.shiftKey)];
      if (!next) return;
      e.preventDefault();
      next.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (
        opener instanceof HTMLElement &&
        opener !== document.body &&
        opener.isConnected &&
        !opener.matches(':disabled') &&
        !overlay?.contains(opener)
      )
        opener.focus({ preventScroll: true });
    };
  }, [active, root]);
}
