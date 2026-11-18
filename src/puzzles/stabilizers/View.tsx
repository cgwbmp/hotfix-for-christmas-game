import { useEffect, useState } from 'react';
import { playSfx, type SfxId } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import type { PuzzleViewProps } from '../types';
import { PADS, type SequenceAction, type SequenceState } from './logic';
import { STAGE, STEP_MS } from './stage';
import '../shared.css';
import './stabilizers.css';

const PAD_COLORS = ['#d4a634', '#c8322b', '#3f6fb0', '#2f6b3a'];

/** Pad icons: shape, position and pitch all differ, so colour is never needed. */
export function PadIcon({ pad }: { pad: number }) {
  switch (pad) {
    case 0:
      return (
        <path
          d="M50 14l10 24 26 2-20 17 7 25-23-14-23 14 7-25-20-17 26-2z"
          fill="#fffaf0"
          stroke="#1d1d1f"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      );
    case 1:
      return (
        <g fill="#fffaf0" stroke="#1d1d1f" strokeWidth="5" strokeLinejoin="round">
          <path d="M30 70c4-6 4-14 4-24a16 16 0 0 1 32 0c0 10 0 18 4 24z" />
          <circle cx="50" cy="78" r="6" />
        </g>
      );
    case 2:
      return (
        <path
          d="M60 18a32 32 0 1 0 22 50 26 26 0 1 1-22-50z"
          fill="#fffaf0"
          stroke="#1d1d1f"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      );
    default:
      return (
        <g fill="#fffaf0" stroke="#1d1d1f" strokeWidth="5" strokeLinejoin="round">
          <path d="M50 14l22 30H60l18 24H22l18-24H28z" />
          <rect x="44" y="68" width="12" height="14" />
        </g>
      );
  }
}

function useLitPlayback(state: SequenceState, dispatch: (a: SequenceAction) => void) {
  const [lit, setLit] = useState<number | null>(null);
  useEffect(() => {
    if (state.phase !== 'watch') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const start = 700;
    for (let i = 0; i < state.length; i++) {
      const pad = STAGE.sequence[i]!;
      timers.push(
        setTimeout(
          () => {
            setLit(pad);
            playSfx(`bell${pad}` as SfxId);
          },
          start + i * STEP_MS,
        ),
      );
      timers.push(setTimeout(() => setLit(null), start + i * STEP_MS + STEP_MS * 0.65));
    }
    timers.push(setTimeout(() => dispatch({ type: 'watched' }), start + state.length * STEP_MS));
    return () => timers.forEach(clearTimeout);
    // Restart playback for each new round, replay or miss.
  }, [state.phase, state.length, state.misses, dispatch]);
  return [lit, setLit] as const;
}

export function View({ state, dispatch, solved }: PuzzleViewProps<SequenceState, SequenceAction>) {
  const t = useT();
  const [lit, setLit] = useLitPlayback(state, dispatch);
  const [shake, setShake] = useState(0);
  const watching = state.phase === 'watch';
  const rounds = STAGE.sequence.length - STAGE.startLength + 1;
  const round = Math.min(rounds, state.length - STAGE.startLength + 1);

  useEffect(() => {
    if (state.misses === 0) return;
    playSfx('bonk');
  }, [state.misses]);

  const press = (pad: number) => {
    if (watching || solved) return;
    setLit(pad);
    setTimeout(() => setLit((l) => (l === pad ? null : l)), 220);
    const expected = STAGE.sequence[state.input.length];
    if (expected !== pad) setShake((n) => n + 1);
    else playSfx(`bell${pad}` as SfxId);
    dispatch({ type: 'press', pad });
  };

  return (
    <div
      className="board seq-board"
      data-phase={state.phase}
      data-length={state.length}
      data-testid="seq-board"
    >
      <div className="seq-status" role="status">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          {watching ? (
            <g fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </g>
          ) : (
            <path
              d="M9 11V5a1.5 1.5 0 0 1 3 0v5-1.5a1.5 1.5 0 0 1 3 0V11v-1a1.5 1.5 0 0 1 3 0v4c0 4-2.5 7-6 7s-5-2-6.5-4L4 14a1.5 1.5 0 0 1 2.5-1.6L9 15z"
              fill="currentColor"
            />
          )}
        </svg>
        <span>{t(watching ? 'puzzle.stabilizers.watch' : 'puzzle.stabilizers.yourTurn')}</span>
      </div>
      <div key={shake} className={`seq-pads ${shake ? 'seq-shake' : ''}`}>
        {Array.from({ length: PADS }, (_, pad) => (
          <button
            key={pad}
            type="button"
            className={`seq-pad seq-pad-${pad} ${lit === pad ? 'is-lit' : ''}`}
            style={{ ['--pad' as string]: PAD_COLORS[pad] }}
            data-testid={`pad-${pad}`}
            aria-label={t(`puzzle.stabilizers.pad${pad}` as TextKey)}
            aria-disabled={watching || solved}
            onClick={() => press(pad)}
          >
            <svg viewBox="0 0 100 100" width="70%" height="70%" aria-hidden="true">
              <PadIcon pad={pad} />
            </svg>
          </button>
        ))}
      </div>
      <div className="seq-footer">
        <div
          className="seq-rounds"
          aria-label={t('puzzle.stabilizers.round', { n: round, total: rounds })}
        >
          {Array.from({ length: rounds }, (_, i) => (
            <span key={i} className={i < round - 1 ? 'done' : i === round - 1 ? 'current' : ''} />
          ))}
        </div>
        <button
          type="button"
          className="hud-button"
          data-testid="seq-replay"
          disabled={watching || solved}
          onClick={() => dispatch({ type: 'replay' })}
        >
          {t('puzzle.stabilizers.replay')}
        </button>
      </div>
    </div>
  );
}

/** Two pads light in turn, then a finger taps the same pads. A made-up pair, not the sequence. */
export function MechanicLoop() {
  return (
    <div className="seq-loop" aria-hidden="true">
      {[0, 1].map((pad) => (
        <div
          key={pad}
          className={`seq-pad seq-loop-pad seq-loop-${pad}`}
          style={{ ['--pad' as string]: PAD_COLORS[pad === 0 ? 3 : 2] }}
        >
          <svg viewBox="0 0 100 100" width="70%" height="70%">
            <PadIcon pad={pad === 0 ? 3 : 2} />
          </svg>
        </div>
      ))}
    </div>
  );
}
