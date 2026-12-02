import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { hideBootLoader } from '../app/boot';
import { intro } from '../app/intro';
import { useT } from '../i18n/useT';
import { AVATAR, AVATAR_BACKGROUND } from '../phone/avatars';
import { PALETTE } from '../world/palette';
import { Clay } from './Clay';
import { useFocusTrap } from './useFocusTrap';

/** Snowall's face as its screens show it (src/world/Snowall.tsx): the avatar's vector fallback. */
function SnowallFace() {
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true">
      <rect width="64" height="48" rx="8" fill={PALETTE.screen} />
      <rect x="18" y="14" width="6" height="8" fill={PALETTE.screenGlow} />
      <rect x="40" y="14" width="6" height="8" fill={PALETTE.screenGlow} />
      <path
        d="M43.3 32.2A14 14 0 0 1 20.7 32.2"
        fill="none"
        stroke={PALETTE.screenGlow}
        strokeWidth="4"
      />
    </svg>
  );
}

/** The box: empty, or ticked (the tick draws in three steps, intro styles in hud.css). */
function CheckBox({ checked }: { checked: boolean }) {
  return (
    <svg className="intro-box" viewBox="0 0 32 32" aria-hidden="true">
      <rect
        x="2.5"
        y="2.5"
        width="27"
        height="27"
        rx="6"
        fill="#fffdf8"
        stroke="currentColor"
        strokeWidth="3"
      />
      {checked && (
        <path
          className="intro-tick"
          d="M8 16.5l5.5 5.5L24.5 10"
          fill="none"
          stroke={PALETTE.evergreen}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
        />
      )}
    </svg>
  );
}

/**
 * Snowall's start screen (T-091, ADR 0021): "Please confirm you are not a bearded intruder" over
 * the forest. Its one button is the click that lets sound play; then "Access granted. Probably."
 * holds for a beat (longer if the forest is still loading) and the story starts. Shown on every
 * page load, the same card for new and returning players. The language and sound controls stay
 * usable above it.
 */
export function IntroCard() {
  const t = useT();
  const { phase, sceneReady } = useStore(intro.store);
  const backdrop = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const open = phase !== 'done';
  // Tab stays on the card and the corner controls (the phone is not shown yet). Esc does nothing:
  // there is nothing to close.
  useFocusTrap(backdrop, open);
  useEffect(() => {
    // The card takes over from the inline loader (index.html) while the forest loads behind it.
    hideBootLoader();
    button.current?.focus({ preventScroll: true });
  }, []);
  if (!open) return null;
  const granted = phase === 'granted';
  return (
    <div
      ref={backdrop}
      className={`intro-backdrop ${sceneReady ? 'is-ready' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      aria-describedby="intro-prompt"
      data-testid="intro"
      data-phase={phase}
    >
      <div className="intro-card">
        <header className="intro-head">
          <span
            className="intro-avatar"
            aria-hidden="true"
            style={{ background: AVATAR_BACKGROUND.snowall }}
          >
            <Clay id={AVATAR.snowall}>
              <SnowallFace />
            </Clay>
          </span>
          <h2 id="intro-title">{t('intro.title')}</h2>
        </header>
        <p id="intro-prompt" className="intro-prompt">
          {t('intro.prompt')}
        </p>
        <button
          ref={button}
          type="button"
          className="hud-button intro-check"
          role="checkbox"
          aria-checked={granted}
          data-testid="intro-start"
          // A second press (double click, held Enter) is ignored by the intro itself; the button
          // stays enabled so focus does not drop to the page.
          onClick={() => intro.press()}
        >
          <CheckBox checked={granted} />
          <span>{t('intro.check')}</span>
        </button>
        {/* Mounted empty, filled on the click, so screen readers announce the line. */}
        <p className="intro-status" role="status" data-testid="intro-granted">
          {granted && (
            <>
              <span>{t('intro.granted')}</span>
              {!sceneReady && <span className="intro-wait">{t('intro.loading')}</span>}
            </>
          )}
        </p>
        <h1 className="intro-game">{t('app.title')}</h1>
        <p className="intro-foot">{t('intro.footer')}</p>
      </div>
    </div>
  );
}
