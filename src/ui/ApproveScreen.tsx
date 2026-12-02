import { useEffect, useRef } from 'react';
import { gameStore } from '../game/gameStore';
import { useGame } from '../game/useGame';
import { useT } from '../i18n/useT';
import { useFocusTrap } from './useFocusTrap';

/**
 * The finale's one action (T-030): a code-review card for Pip's fix that
 * whitelists Santa, with a single "Approve" button. There is no way to fail.
 */
export function ApproveScreen() {
  const t = useT();
  const open = useGame((s) => s.session.overlay?.kind === 'approve');
  const card = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  // Tab stays on the card (and the phone and corner controls). Esc steps back out to the forest;
  // the door opens the card again (T-080, owner to confirm: the card has no close button).
  useFocusTrap(backdrop, open, {
    onEscape: () => {
      if (!gameStore.getState().session.phoneOpen) gameStore.getState().setOverlay(null);
    },
  });
  useEffect(() => {
    // The card, not the button: a held Enter must not approve on repeat.
    if (open) card.current?.focus();
  }, [open]);
  if (!open) return null;
  const approve = () => {
    const s = gameStore.getState();
    s.setOverlay(null);
    s.dispatch({ type: 'fixApproved' });
  };
  return (
    <div
      ref={backdrop}
      className="approve-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-title"
      data-testid="approve-screen"
    >
      <div className="approve-card" ref={card} tabIndex={-1}>
        <header>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <circle cx="6" cy="6" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="6" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="18" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path
              d="M6 8.5v7M18 15.5V10a3 3 0 0 0-3-3h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <h2 id="approve-title">{t('approve.title')}</h2>
        </header>
        <p className="approve-sub">{t('approve.subtitle')}</p>
        <div className="diff">
          <div className="diff-file">{t('approve.file')}</div>
          {/* The −/+ marks are read as words (T-080): a plain div's aria-label is ignored. */}
          <div className="diff-line del">
            <span aria-hidden="true">−</span>
            <span className="sr-only">{t('approve.removed')}: </span>{' '}
            <code>{t('approve.lineOld')}</code>
          </div>
          <div className="diff-line add">
            <span aria-hidden="true">+</span>
            <span className="sr-only">{t('approve.added')}: </span>{' '}
            <code>{t('approve.lineNew')}</code>
          </div>
        </div>
        <div className="approve-foot">
          <span>{t('approve.reviewer')}</span>
          <button
            type="button"
            className="hud-button approve-button"
            data-testid="approve-button"
            onClick={approve}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M5 12l5 5 9-10"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>{' '}
            {t('approve.button')}
          </button>
        </div>
      </div>
    </div>
  );
}
