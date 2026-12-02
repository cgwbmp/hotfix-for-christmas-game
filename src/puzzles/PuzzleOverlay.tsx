import { useCallback, useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/sfx';
import { chat } from '../game/chatInstance';
import { gameStore } from '../game/gameStore';
import { getStation, type StationId } from '../game/stations';
import { useGame } from '../game/useGame';
import type { TextKey } from '../i18n/translate';
import { useT } from '../i18n/useT';
import { pulse } from '../ui/haptics';
import { useFocusTrap } from '../ui/useFocusTrap';
import { prefersReducedMotion } from '../world/animClock';
import { Backdrop } from './Backdrop';
import { PuzzleKeysContext, useBoardCursor } from './keyboard';
import { loadPuzzle } from './registry';
import type { ErasedPuzzle } from './types';
import './puzzle.css';
// Eager, so the shared board rules load before every lazy puzzle's overrides of them.
import './shared.css';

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

/**
 * The close transition (T-062): a copy of the closing screen, with no test ids, ids, labels or
 * input, fades away over the forest (puzzle.css `.is-closing`). The real screen goes at once, so
 * the flow, the forest's frame loop and anything waiting on the test ids see no delay.
 */
function fadeOut(el: HTMLElement | null) {
  if (!el?.parentNode || prefersReducedMotion()) return;
  const ghost = el.cloneNode(true) as HTMLElement;
  for (const n of [ghost, ...ghost.querySelectorAll('[data-testid], [id]')])
    for (const a of [
      'data-testid',
      'id',
      'role',
      'aria-modal',
      'aria-labelledby',
      'aria-describedby',
      'data-station',
    ])
      n.removeAttribute(a);
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  ghost.classList.add('is-closing');
  el.parentNode.insertBefore(ghost, el);
  const remove = () => ghost.remove();
  ghost.addEventListener('animationend', remove);
  setTimeout(remove, 400);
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
  const stage = useRef<HTMLElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const solvedRef = useRef(false);
  // Keyboard play (T-080): the key hint shows once the player uses the keyboard here.
  const [keyboard, setKeyboard] = useState(false);
  const cursor = useBoardCursor(root, stage, !solved, () => setKeyboard(true));
  // On short screens the hint takes a line under the board, shrinking it: keep the cursor in view.
  useEffect(() => {
    const a = document.activeElement;
    if (keyboard && a && stage.current?.contains(a)) a.scrollIntoView?.({ block: 'nearest' });
  }, [keyboard]);

  const close = () => {
    if (solvedRef.current) return;
    playSfx('close');
    gameStore.getState().flush();
    gameStore.getState().setOverlay(null);
  };

  const closePrompt = () => {
    setConfirmReset(false);
    resetButton.current?.focus({ preventScroll: true });
  };

  // Tab stays in the overlay (and the phone and corner controls); Esc closes the reset prompt,
  // else the puzzle. With the chat open, Esc closes the chat first (Phone.tsx).
  useFocusTrap(root, true, {
    onEscape: () => {
      if (gameStore.getState().session.phoneOpen) return;
      if (confirmReset) closePrompt();
      else close();
    },
  });

  useEffect(() => {
    chat.playGoal(id);
    if (!PLAYTEST) return;
    playtest?.opened(id);
    return () => playtest?.closed(id);
  }, [id]);

  // After the trap, which notes what had focus before (to give it back on close).
  useEffect(() => {
    // Focus the dialog itself, not a button: a held Enter (from entering the
    // hangar) must not press "close" on repeat.
    root.current?.focus();
  }, []);

  // As the overlay closes (the player, or the solve), its copy fades out (T-062).
  useEffect(
    () =>
      gameStore.subscribe((now, was) => {
        if (was.session.overlay && !now.session.overlay) fadeOut(root.current);
      }),
    [],
  );

  // The latest state, so several actions in one frame chain correctly.
  const latest = useRef(state);

  const dispatch = useCallback(
    (action: unknown) => {
      if (solvedRef.current) return;
      const prev = latest.current;
      const next = mod.apply(prev, action);
      latest.current = next;
      // A short vibration where supported (T-062): each action, a miss, the solve.
      const { muted } = gameStore.getState().settings;
      if (mod.isSolved(next)) pulse('solve', muted);
      else if (next !== prev) pulse(mod.attemptFailed?.(prev, next) ? 'miss' : 'tap', muted);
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
    closePrompt();
    playSfx('click');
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
      aria-describedby="puzzle-goal puzzle-keys"
      data-testid="puzzle-overlay"
      data-station={id}
      tabIndex={-1}
      onKeyDownCapture={cursor.onKeyDownCapture}
      onKeyDown={cursor.onKeyDown}
      onFocus={cursor.onFocus}
    >
      <Backdrop id={id} />
      <header className="puzzle-bar">
        <h2 id="puzzle-title" className="puzzle-title">
          {t(station.systemKey as TextKey)}
        </h2>
        {/* Pip's goal, read with the dialog's name when it opens (the chat stays quiet in puzzles). */}
        <p id="puzzle-goal" className="sr-only">
          {t(`goal.${id}` as TextKey)}
        </p>
      </header>
      <main className="puzzle-stage" ref={stage}>
        <PuzzleKeysContext value={cursor.register}>
          <View state={state} dispatch={dispatch} solved={solved} />
        </PuzzleKeysContext>
      </main>
      <p
        id="puzzle-keys"
        className={keyboard ? 'puzzle-keys' : 'sr-only'}
        data-testid="puzzle-keys"
      >
        {t(`puzzle.keys.${id}` as TextKey)}
      </p>
      <footer className="puzzle-actions">
        <button
          ref={resetButton}
          type="button"
          className="icon-button"
          aria-label={t('puzzle.reset')}
          data-testid="puzzle-reset"
          disabled={solved}
          onClick={() => {
            setConfirmReset(true);
            playSfx('click');
          }}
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
              {/* The prompt takes focus; Esc or Cancel hands it back to the reset button. */}
              <button
                type="button"
                className="hud-button"
                autoFocus
                onClick={() => {
                  closePrompt();
                  playSfx('click');
                }}
              >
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
