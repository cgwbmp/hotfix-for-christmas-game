import { useStore } from 'zustand';
import { coldOpenStore } from '../app/coldOpen';
import { useT } from '../i18n/useT';
import { useIsTouch } from './useIsTouch';

/** Pulsing WASD (desktop) or joystick (touch) hint until Mary's first step (T-017). */
export function MoveHint() {
  const t = useT();
  const show = useStore(coldOpenStore, (s) => s.moveHint);
  const touch = useIsTouch();
  if (!show) return null;
  return (
    <div className={`move-hint ${touch ? 'is-touch' : ''}`} data-testid="move-hint" role="status">
      {touch ? (
        <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" />
          <circle cx="32" cy="32" r="12" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 120 80" width="96" height="64" aria-hidden="true">
          {[
            [44, 4],
            [4, 42],
            [44, 42],
            [84, 42],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="32"
              height="32"
              rx="6"
              fill="#fffaf0"
              stroke="currentColor"
              strokeWidth="3"
            />
          ))}
          <path
            d="M60 14l-6 8h12zM14 58l8-6v12zM60 66l-6-8h12zM106 58l-8-6v12z"
            fill="currentColor"
          />
        </svg>
      )}
      <span>{t(touch ? 'hud.moveHintTouch' : 'hud.moveHintKeys')}</span>
    </div>
  );
}
