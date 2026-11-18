import { useState } from 'react';
import { useStore } from 'zustand';
import { endingStore, startOver } from '../game/finale';
import { gameStore } from '../game/gameStore';
import { useGame } from '../game/useGame';
import { useT } from '../i18n/useT';
import { lazy, Suspense } from 'react';

const Playtest =
  import.meta.env.VITE_PLAYTEST === '1' && new URLSearchParams(location.search).has('playtest')
    ? lazy(() => import('../debug/PlaytestSummary').then((m) => ({ default: m.PlaytestSummary })))
    : null;

/** "You saved Christmas" (T-030), with start over (proposal for T-042). No share or credits (owner, 2026-11-18). */
export function EndingCard() {
  const t = useT();
  const ended = useGame((s) => s.flow === 'ended');
  const open = useStore(endingStore, (s) => s.open);
  const [panel, setPanel] = useState<'none' | 'confirm'>('none');
  if (!ended) return null;
  if (!open) {
    return (
      <button
        type="button"
        className="hud-button ending-reopen"
        aria-label={t('ending.open')}
        data-testid="ending-reopen"
        onClick={() => endingStore.setState({ open: true })}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path
            d="M12 2l3 6.5 7 .7-5.2 4.8 1.5 7L12 17.4 5.7 21l1.5-7L2 9.2l7-.7z"
            fill="#d4a634"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      </button>
    );
  }
  return (
    <div
      className="approve-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
      data-testid="ending-card"
    >
      <div className="approve-card ending">
        <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
          <path
            d="M32 4l8 17 18 2-13.5 12.5 4 18L32 44l-16.5 9.5 4-18L6 23l18-2z"
            fill="#d4a634"
            stroke="#1d1d1f"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </svg>
        <h2 id="ending-title">{t('ending.title')}</h2>
        <p>{t('ending.subtitle')}</p>
        {panel === 'none' && (
          <div className="ending-buttons">
            <button
              type="button"
              className="hud-button"
              data-testid="start-over"
              onClick={() => setPanel('confirm')}
            >
              {t('ending.startOver')}
            </button>
            <button
              type="button"
              className="hud-button"
              data-testid="ending-close"
              onClick={() => endingStore.setState({ open: false })}
            >
              {t('ending.close')}
            </button>
          </div>
        )}
        {Playtest && (
          <Suspense fallback={null}>
            <Playtest />
          </Suspense>
        )}
        {panel === 'confirm' && (
          <section className="ending-panel" role="alertdialog" aria-label={t('ending.startOver')}>
            <p>{t('ending.startOverConfirm')}</p>
            <div className="modal-buttons">
              {/* The pressed "Start over" button is gone; keep keyboard focus in the card. */}
              <button
                type="button"
                className="hud-button"
                autoFocus
                onClick={() => setPanel('none')}
              >
                {t('ending.cancel')}
              </button>
              <button
                type="button"
                className="hud-button danger"
                data-testid="start-over-yes"
                onClick={() => startOver(gameStore)}
              >
                {t('ending.startOver')}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
