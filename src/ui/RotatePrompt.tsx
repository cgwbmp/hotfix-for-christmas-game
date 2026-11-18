import { useEffect, useSyncExternalStore } from 'react';
import { useT } from '../i18n/useT';
import { setInputBlocked } from '../world/input';
import { useIsTouch } from './useIsTouch';

const QUERY = '(orientation: portrait)';

function subscribe(fn: () => void) {
  const mq = matchMedia(QUERY);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
}

export function usePortraitPhone(): boolean {
  const touch = useIsTouch();
  const portrait = useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
  return touch && portrait;
}

/** Phones in portrait: a full-screen "turn sideways" prompt; the game pauses behind it (T-012). */
export function RotatePrompt() {
  const t = useT();
  const show = usePortraitPhone();
  useEffect(() => {
    setInputBlocked('portrait', show);
  }, [show]);
  if (!show) return null;
  return (
    <div
      className="rotate-prompt"
      role="alertdialog"
      aria-label={t('hud.rotate')}
      data-testid="rotate-prompt"
    >
      <svg viewBox="0 0 64 64" width="96" height="96" aria-hidden="true">
        <rect
          x="20"
          y="8"
          width="24"
          height="44"
          rx="4"
          fill="#fffaf0"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          d="M48 44a14 14 0 0 0 6-16M54 28l-5 1 3 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <p>{t('hud.rotate')}</p>
    </div>
  );
}
