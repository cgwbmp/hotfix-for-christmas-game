import { useEffect, useRef } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import { Clay } from '../../ui/Clay';
import { usePuzzleKeys } from '../keyboard';
import type { PuzzleViewProps } from '../types';
import { SYMBOLS, apply, isSolved, type CodeAction, type CodeState } from './logic';
import { STAGE } from './stage';
import '../shared.css';
import './comms.css';

const COLORS = ['#f2c94c', '#2f6b3a', '#c8322b', '#9fd3f0', '#d9a0e0', '#f0e2b6'];

const SYMBOL_SPRITES = [
  'comms/symbol-0',
  'comms/symbol-1',
  'comms/symbol-2',
  'comms/symbol-3',
  'comms/symbol-4',
  'comms/symbol-5',
] as const;

/**
 * The MVP symbol shapes. `full` is the MVP drawing; `fill` is the clay sprite's source (no ink
 * outline, except the snowflake's arms, which are ink); `outline` is the ink alone, drawn crisp
 * over the clay so the shapes stay sharp at 24 px.
 */
export function SymbolSvg({
  s,
  paint = 'full',
}: {
  s: number;
  paint?: 'full' | 'fill' | 'outline';
}) {
  const ink = {
    stroke: paint === 'fill' ? 'none' : '#1d1d1f',
    strokeWidth: 5,
    strokeLinejoin: 'round' as const,
    fill: paint === 'outline' ? 'none' : COLORS[s],
  };
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      {s === 0 && <path d="M50 10l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z" {...ink} />}
      {s === 1 && <path d="M50 8l26 36H62l20 28H18l20-28H24zM44 72h12v18H44z" {...ink} />}
      {s === 2 && (
        <path
          d="M24 76c6-8 6-18 6-30a20 20 0 0 1 40 0c0 12 0 22 6 30zM42 82a8 8 0 0 0 16 0"
          {...ink}
        />
      )}
      {s === 3 && (
        <g stroke="#1d1d1f" strokeWidth="9" strokeLinecap="round">
          <path d="M50 10v80M15 30l70 40M85 30L15 70" />
          <circle cx="50" cy="50" r="12" {...ink} strokeWidth="5" />
        </g>
      )}
      {s === 4 && (
        <g {...ink}>
          <rect x="16" y="38" width="68" height="50" />
          <rect x="10" y="26" width="80" height="16" />
          <path d="M50 26v62" fill="none" />
        </g>
      )}
      {s === 5 && <path d="M62 10a40 40 0 1 0 28 66 32 32 0 1 1-28-66z" {...ink} />}
    </svg>
  );
}

/** Each symbol is a distinct shape; colour is extra. Clay body, crisp vector outline (T-059). */
export function SymbolGlyph({ s, size = 32 }: { s: number; size?: number }) {
  return (
    <span className="symbol-glyph" style={{ width: size, height: size }} aria-hidden="true">
      <Clay id={SYMBOL_SPRITES[s]!}>
        <SymbolSvg s={s} />
      </Clay>
      <SymbolSvg s={s} paint="outline" />
    </span>
  );
}

function Pegs({ exact, near }: { exact: number; near: number }) {
  return (
    <span className="comms-pegs" aria-hidden="true">
      {Array.from({ length: exact }, (_, i) => (
        <svg key={`e${i}`} viewBox="0 0 20 20" width="16" height="16">
          <path
            d="M10 1l2.6 6 6.4.5-4.9 4.2 1.5 6.3L10 14.6 4.4 18l1.5-6.3L1 7.5 7.4 7z"
            fill="#1d1d1f"
          />
        </svg>
      ))}
      {Array.from({ length: near }, (_, i) => (
        <svg key={`n${i}`} viewBox="0 0 20 20" width="16" height="16">
          <path
            d="M10 1l2.6 6 6.4.5-4.9 4.2 1.5 6.3L10 14.6 4.4 18l1.5-6.3L1 7.5 7.4 7z"
            fill="none"
            stroke="#1d1d1f"
            strokeWidth="1.8"
          />
        </svg>
      ))}
      <span className="comms-nums">
        {exact}·{near}
      </span>
    </span>
  );
}

export function View({ state, dispatch, solved }: PuzzleViewProps<CodeState, CodeAction>) {
  const t = useT();
  const list = useRef<HTMLOListElement>(null);
  const full = state.current.every((x) => x !== null);
  const name = (s: number) => t(`puzzle.comms.sym${s}` as TextKey);

  // Backspace clears the last filled slot (T-080), as tapping that slot does.
  usePuzzleKeys((e) => {
    if (e.key !== 'Backspace') return false;
    const slot = state.current.findLastIndex((s) => s !== null);
    if (slot >= 0 && !solved) {
      dispatch({ type: 'clear', slot });
      playSfx('pickup');
    }
    return true;
  });

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [state.history.length]);

  return (
    <div className="board comms-board">
      <div className="comms-left">
        <ol
          className="comms-history"
          ref={list}
          aria-label={t('puzzle.comms.history')}
          data-testid="comms-history"
          data-count={state.history.length}
        >
          {state.history.map((g, i) => (
            <li
              key={i}
              aria-label={`${g.code.map(name).join(', ')}: ${t('puzzle.comms.feedback', { exact: g.exact, near: g.near })}`}
            >
              {g.code.map((s, k) => (
                <SymbolGlyph key={k} s={s} size={24} />
              ))}
              <Pegs exact={g.exact} near={g.near} />
            </li>
          ))}
        </ol>
        <div className="comms-legend" aria-hidden="true">
          <Pegs exact={1} near={0} />
          <span>{t('puzzle.comms.legendExact')}</span>
          <Pegs exact={0} near={1} />
          <span>{t('puzzle.comms.legendNear')}</span>
        </div>
      </div>
      <div className="comms-right">
        <div className="comms-slots">
          {state.current.map((s, i) => (
            <button
              key={i}
              type="button"
              className="comms-slot"
              data-testid={`slot-${i}`}
              aria-label={
                s === null
                  ? t('puzzle.comms.slotEmpty', { n: i + 1 })
                  : t('puzzle.comms.slot', { n: i + 1, symbol: name(s) })
              }
              disabled={solved || s === null}
              onClick={() => {
                dispatch({ type: 'clear', slot: i });
                playSfx('pickup');
              }}
            >
              {s !== null && <SymbolGlyph s={s} size={34} />}
            </button>
          ))}
        </div>
        <div className="comms-palette" role="group" aria-label={t('puzzle.comms.palette')}>
          {Array.from({ length: SYMBOLS }, (_, s) => (
            <button
              key={s}
              type="button"
              className="comms-symbol"
              data-testid={`symbol-${s}`}
              aria-label={name(s)}
              disabled={solved || full}
              onClick={() => {
                dispatch({ type: 'add', symbol: s });
                playSfx('tap', { variation: 0.4 });
              }}
            >
              <SymbolGlyph s={s} size={30} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="hud-button"
          data-testid="comms-send"
          disabled={!full || solved}
          onClick={() => {
            dispatch({ type: 'submit' });
            playSfx('guess');
            // The reply; a winning guess gets the solved chime instead.
            if (!isSolved(STAGE, apply(STAGE, state, { type: 'submit' }))) playSfx('feedback');
          }}
        >
          {t('puzzle.comms.send')}
        </button>
      </div>
    </div>
  );
}

/** Symbols drop into the four slots of a made-up guess and two feedback stars appear. */
export function MechanicLoop() {
  return (
    <div className="comms-loop" aria-hidden="true">
      {[1, 4, 4, 1].map((s, i) => (
        <span key={i} className={`comms-loop-slot comms-loop-${i}`}>
          <SymbolGlyph s={s} size={34} />
        </span>
      ))}
      <span className="comms-loop-fb">
        <Pegs exact={1} near={1} />
      </span>
    </div>
  );
}
