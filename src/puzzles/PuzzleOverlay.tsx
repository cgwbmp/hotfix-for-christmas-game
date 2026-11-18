import { useCallback, useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/sfx';
import { chat } from '../game/chatInstance';
import { gameStore } from '../game/gameStore';
import { getStation, type StationId } from '../game/stations';
import { useGame } from '../game/useGame';
import type { TextKey } from '../i18n/translate';
import { useT } from '../i18n/useT';
import { loadPuzzle } from './registry';
import type { ErasedPuzzle } from './types';
import './puzzle.css';

/** Playtest stats (T-034) exist only in playtest builds; elsewhere this is dead code. */
const PLAYTEST = import.meta.env.VITE_PLAYTEST === '1';
let playtest: (typeof import('../debug/playtest'))['playtest'] | null = null;
if (PLAYTEST) {
  void import('../debug/playtest').then((m) => {
    if (m.playtestEnabled()) playtest = m.playtest;
  });
}

/** How long the success beat stays before the overlay closes (≥ 1 s, T-014). */
export const SUCCESS_BEAT_MS = 1600;

/** Keeps Tab inside the overlay and the phone (which stays usable during puzzles). */
function useFocusTrap(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !root.current) return;
      const scope = [root.current, document.querySelector<HTMLElement>('.phone')].filter(
        (x): x is HTMLElement => x !== null,
      );
      const focusables = scope.flatMap((el) => [
        ...el.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ]);
      if (focusables.length === 0) return;
      const i = focusables.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey
        ? focusables[(i - 1 + focusables.length) % focusables.length]
        : focusables[(i + 1) % focusables.length];
      e.preventDefault();
      next?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [root]);
}

function Shell({ id, mod }: { id: StationId; mod: ErasedPuzzle }) {
  const t = useT();
  const station = getStation(id);
  const [state, setState] = useState<unknown>(() => {
    const saved = gameStore.getState().puzzles[id];
    return (saved !== undefined ? mod.deserialize(saved) : null) ?? mod.initialState();
  });
  const [solved, setSolved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const solvedRef = useRef(false);
  useFocusTrap(root);

  useEffect(() => {
    chat.playGoal(id);
    if (!PLAYTEST) return;
    playtest?.opened(id);
    return () => playtest?.closed(id);
  }, [id]);

  useEffect(() => {
    // Focus the dialog itself, not a button: a held Enter (from entering the
    // hangar) must not press "close" on repeat.
    root.current?.focus();
  }, []);

  const close = () => {
    if (solvedRef.current) return;
    gameStore.getState().flush();
    gameStore.getState().setOverlay(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || gameStore.getState().session.phoneOpen) return;
      if (confirmReset) setConfirmReset(false);
      else close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The latest state, so several actions in one frame chain correctly.
  const latest = useRef(state);

  const dispatch = useCallback(
    (action: unknown) => {
      if (solvedRef.current) return;
      const next = mod.apply(latest.current, action);
      latest.current = next;
      setState(next);
      gameStore.getState().setPuzzleState(id, mod.serialize(next));
      if (mod.isSolved(next)) {
        solvedRef.current = true;
        setSolved(true);
        playSfx('solve');
        setTimeout(() => {
          const s = gameStore.getState();
          s.dispatch({ type: 'stationSolved', id });
          s.clearPuzzleState(id);
          s.setOverlay(null);
        }, SUCCESS_BEAT_MS);
      }
    },
    [id, mod],
  );

  const reset = () => {
    if (PLAYTEST) playtest?.reset(id);
    const fresh = mod.initialState();
    latest.current = fresh;
    setState(fresh);
    gameStore.getState().setPuzzleState(id, mod.serialize(fresh));
    setConfirmReset(false);
  };

  // Pip's goal message introduces each puzzle; there is no help button or mechanic
  // demo (owner decision 2026-11-18). Modules keep their MechanicLoop for now.
  const { View } = mod;
  return (
    <div
      ref={root}
      className={`puzzle-overlay station-${id}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="puzzle-title"
      data-testid="puzzle-overlay"
      data-station={id}
      tabIndex={-1}
    >
      <header className="puzzle-bar">
        <h2 id="puzzle-title" className="puzzle-title">
          {t(station.systemKey as TextKey)}
        </h2>
      </header>
      <main className="puzzle-stage">
        <View state={state} dispatch={dispatch} solved={solved} />
      </main>
      <footer className="puzzle-actions">
        <button
          type="button"
          className="icon-button"
          aria-label={t('puzzle.reset')}
          data-testid="puzzle-reset"
          disabled={solved}
          onClick={() => setConfirmReset(true)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              d="M4 12a8 8 0 1 0 2.6-5.9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M3 3v6h6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={t('puzzle.close')}
          data-testid="puzzle-close"
          onClick={close}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </footer>
      {confirmReset && (
        <div
          className="puzzle-modal"
          role="alertdialog"
          aria-labelledby="reset-q"
          data-testid="reset-confirm"
        >
          <div className="puzzle-modal-card">
            <p id="reset-q">{t('puzzle.resetConfirm')}</p>
            <div className="modal-buttons">
              <button type="button" className="hud-button" onClick={() => setConfirmReset(false)}>
                {t('puzzle.cancel')}
              </button>
              <button
                type="button"
                className="hud-button danger"
                data-testid="reset-yes"
                onClick={reset}
              >
                {t('puzzle.resetYes')}
              </button>
            </div>
          </div>
        </div>
      )}
      {solved && (
        <div className="puzzle-success" role="status" data-testid="puzzle-success">
          <svg viewBox="0 0 48 48" width="72" height="72" aria-hidden="true">
            <circle cx="24" cy="24" r="22" fill="#2f6b3a" />
            <path
              d="M13 25l7 7 15-16"
              fill="none"
              stroke="#fff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{t('puzzle.solved')}</span>
        </div>
      )}
    </div>
  );
}

/** The full-screen puzzle layer over the forest (T-014). */
export function PuzzleOverlay() {
  const station = useGame((s) =>
    s.session.overlay?.kind === 'puzzle' ? s.session.overlay.station : null,
  );
  const [loaded, setLoaded] = useState<{ id: StationId; mod: ErasedPuzzle } | null>(null);

  useEffect(() => {
    if (!station) return;
    let live = true;
    void loadPuzzle(station).then((mod) => {
      if (live) setLoaded({ id: station, mod });
    });
    return () => {
      live = false;
    };
  }, [station]);

  if (!station || loaded?.id !== station) return null;
  return <Shell key={station} id={station} mod={loaded.mod} />;
}
