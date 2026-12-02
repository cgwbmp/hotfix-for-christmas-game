import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import { Clay, preloadSprites, SvgClay } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import { BLOCKS, run, type Block, type Heading, type NavAction, type NavState } from './logic';
import { CHIMNEYS, STAGE } from './stage';
import '../shared.css';
import './navigation.css';

export function BlockGlyph({ b, size = 28 }: { b: Block; size?: number }) {
  const s = {
    fill: 'none',
    stroke: '#1d1d1f',
    strokeWidth: 3.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {b === 'F' && <path d="M12 20V5M6 11l6-6 6 6" {...s} />}
      {b === 'L' && <path d="M17 20v-6a5 5 0 0 0-5-5H6M10 5L6 9l4 4" {...s} />}
      {b === 'R' && <path d="M7 20v-6a5 5 0 0 1 5-5h6M14 5l4 4-4 4" {...s} />}
      {b === 'LOOP' && <path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" {...s} />}
    </svg>
  );
}

/** Clay sleighs, one per heading so the light stays upper left (T-059). */
const SLEIGH_SPRITES = [
  'navigation/sleigh-0',
  'navigation/sleigh-1',
  'navigation/sleigh-2',
  'navigation/sleigh-3',
] as const;

preloadSprites(SLEIGH_SPRITES);

/** A command block (T-059): a clay brick under the MVP's crisp vector arrow. */
function ClayBlock({ b, size }: { b: Block; size?: number }) {
  return (
    <span className="nav-brick">
      <Clay id="navigation/block" />
      <BlockGlyph b={b} size={size} />
    </span>
  );
}

/** A chimney; also the source of its clay sprite. */
export function ChimneySvg() {
  return (
    <g>
      <rect x="28" y="22" width="44" height="66" fill="#c8322b" stroke="#1d1d1f" strokeWidth="6" />
      <path d="M28 44h44M28 66h44M50 22v22M40 44v22M60 66v22" stroke="#1d1d1f" strokeWidth="4" />
    </g>
  );
}

/** A cloud; also the source of its clay sprite. */
export function CloudSvg() {
  return (
    <path
      d="M22 70a16 16 0 0 1 4-31 20 20 0 0 1 38-6 16 16 0 0 1 14 37z"
      fill="#fffaf0"
      stroke="#1d1d1f"
      strokeWidth="6"
      strokeLinejoin="round"
    />
  );
}

/** The goal star; also the source of its clay sprite. */
export function GoalSvg() {
  return (
    <path
      d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z"
      fill="#f2c94c"
      stroke="#1d1d1f"
      strokeWidth="6"
      strokeLinejoin="round"
    />
  );
}

function ClaySleigh({ heading }: { heading: Heading }) {
  return (
    <SvgClay id={SLEIGH_SPRITES[heading]}>
      <Sleigh heading={heading} />
    </SvgClay>
  );
}

/** The MVP sleigh; also the source of its clay sprites (`sprite` turns it in SVG, not CSS). */
export function Sleigh({ heading, sprite = false }: { heading: Heading; sprite?: boolean }) {
  return (
    <g
      transform={sprite ? `rotate(${heading * 90} 50 50)` : undefined}
      style={
        sprite
          ? undefined
          : {
              transform: `rotate(${heading * 90}deg)`,
              transformOrigin: '50px 50px',
              transformBox: 'view-box',
            }
      }
    >
      <path
        d="M50 14L74 78H26z"
        fill="#c8322b"
        stroke="#1d1d1f"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path d="M36 70h28" stroke="#d4a634" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

const STEP_MS = 420;

export function View({ state, dispatch, solved }: PuzzleViewProps<NavState, NavAction>) {
  const t = useT();
  const [anim, setAnim] = useState<{ i: number } | null>(null);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const program = useRef<HTMLOListElement>(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const preview = run(STAGE, state.program);
  const running = anim !== null;
  const shownRun = running ? preview : state.lastRun;
  const pos = shownRun && (running ? shownRun.steps[anim.i - 1] : shownRun.steps.at(-1));
  const sleigh = pos ?? STAGE.start;
  const activeSlot = running && anim.i > 0 ? preview.steps[anim.i - 1]?.slot : undefined;
  const failSlot =
    !running && state.lastRun && state.lastRun.outcome !== 'goal' ? state.lastRun.failSlot : null;
  const locked = running || solved;

  const start = () => {
    if (locked) return;
    const r = preview;
    setAnim({ i: 0 });
    playSfx('run');
    const ms = STEP_MS / speed;
    r.steps.forEach((_, k) => {
      timers.current.push(
        setTimeout(
          () => {
            setAnim({ i: k + 1 });
            playSfx('glide', { variation: 0.2 });
          },
          ms * (k + 1),
        ),
      );
    });
    timers.current.push(
      setTimeout(
        () => {
          setAnim(null);
          if (r.outcome === 'crash') playSfx('crash');
          else if (r.outcome === 'short') playSfx('notYet');
          dispatch({ type: 'run' });
        },
        ms * (r.steps.length + 1) + 150,
      ),
    );
  };

  /**
   * Keyboard on a step (T-080): Enter, Space, Delete or Backspace clears it, as a tap does;
   * Shift with an arrow moves its block one step earlier or later, as a drag does, and the cursor
   * follows the block.
   */
  const slotKeys = (e: React.KeyboardEvent, i: number) => {
    const b = state.program[i];
    if (!b || locked) return;
    if (['Enter', ' ', 'Delete', 'Backspace'].includes(e.key)) {
      e.preventDefault();
      dispatch({ type: 'clear', slot: i });
      playSfx('pickup');
      return;
    }
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!e.shiftKey || step === undefined) return;
    e.preventDefault();
    const to = i + step;
    if (to < 0 || to >= state.program.length) return;
    dispatch({ type: 'move', from: i, to });
    playSfx('block');
    program.current?.querySelector<HTMLElement>(`[data-nav-slot="${to}"]`)?.focus();
  };

  const addBlock = (b: Block) => {
    const slot = state.program.indexOf(null);
    if (slot < 0 || locked) return;
    dispatch({ type: 'set', slot, block: b });
    playSfx('block');
  };

  return (
    <div className="board nav-board">
      <svg
        className="nav-map"
        viewBox={`0 0 ${STAGE.cols * 100} ${STAGE.rows * 100}`}
        role="img"
        aria-label={t('puzzle.nav.map', {
          row: sleigh.r + 1,
          col: sleigh.c + 1,
          goalRow: STAGE.goal.r + 1,
          goalCol: STAGE.goal.c + 1,
        })}
        data-testid="nav-map"
        data-sleigh={`${sleigh.r},${sleigh.c}`}
      >
        {Array.from({ length: STAGE.rows * STAGE.cols }, (_, i) => {
          const r = Math.floor(i / STAGE.cols);
          const c = i % STAGE.cols;
          return (
            <rect
              key={i}
              x={c * 100 + 3}
              y={r * 100 + 3}
              width="94"
              height="94"
              rx="10"
              fill={(r + c) % 2 ? '#dfe9f2' : '#eef4f8'}
            />
          );
        })}
        {STAGE.obstacles.map((o) => (
          <g key={`${o.r},${o.c}`} transform={`translate(${o.c * 100} ${o.r * 100})`}>
            {CHIMNEYS.has(`${o.r},${o.c}`) ? (
              <SvgClay id="navigation/chimney">
                <ChimneySvg />
              </SvgClay>
            ) : (
              <SvgClay id="navigation/cloud">
                <CloudSvg />
              </SvgClay>
            )}
          </g>
        ))}
        <g transform={`translate(${STAGE.goal.c * 100} ${STAGE.goal.r * 100})`}>
          <SvgClay id="navigation/star">
            <GoalSvg />
          </SvgClay>
        </g>
        {shownRun && (
          <polyline
            points={[STAGE.start, ...shownRun.steps.slice(0, running ? anim.i : undefined)]
              .map((p) => `${p.c * 100 + 50},${p.r * 100 + 50}`)
              .join(' ')}
            fill="none"
            stroke="#d4a634"
            strokeWidth="8"
            strokeDasharray="12 10"
            strokeLinecap="round"
          />
        )}
        <g transform={`translate(${sleigh.c * 100} ${sleigh.r * 100})`}>
          <ClaySleigh heading={sleigh.heading} />
          {failSlot !== null && state.lastRun?.outcome === 'crash' && (
            <g>
              <circle cx="84" cy="16" r="14" fill="#c8322b" stroke="#1d1d1f" strokeWidth="4" />
              <path d="M84 9v9M84 22v1" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            </g>
          )}
        </g>
      </svg>
      <div className="nav-side">
        <ol
          ref={program}
          className="nav-program"
          aria-label={t('puzzle.nav.program')}
          data-testid="nav-program"
        >
          {state.program.map((b, i) => (
            <li key={i}>
              <button
                type="button"
                className={`nav-slot ${activeSlot === i ? 'is-active' : ''} ${failSlot === i ? 'is-fail' : ''} ${dragFrom === i ? 'is-dragging' : ''}`}
                data-testid={`nav-slot-${i}`}
                data-block={b ?? ''}
                data-nav-slot={i}
                aria-label={
                  b
                    ? t('puzzle.nav.slot', { n: i + 1, block: t(`puzzle.nav.${b}` as TextKey) })
                    : t('puzzle.nav.slotEmpty', { n: i + 1 })
                }
                disabled={locked}
                onPointerDown={(e) => {
                  if (!b) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragFrom(i);
                }}
                onPointerUp={(e) => {
                  if (dragFrom === null) return;
                  const el = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>('[data-nav-slot]');
                  const to = el ? Number(el.dataset.navSlot) : i;
                  setDragFrom(null);
                  if (to !== i) dispatch({ type: 'move', from: i, to });
                  else dispatch({ type: 'clear', slot: i });
                  playSfx(to !== i ? 'block' : 'pickup');
                }}
                onKeyDown={(e) => slotKeys(e, i)}
              >
                <span className="nav-slot-n">{i + 1}</span>
                {b && <ClayBlock b={b} />}
              </button>
            </li>
          ))}
        </ol>
        <div className="nav-palette" role="group" aria-label={t('puzzle.nav.palette')}>
          {BLOCKS.map((b) => (
            <button
              key={b}
              type="button"
              className="nav-block"
              data-testid={`nav-block-${b}`}
              aria-label={t(`puzzle.nav.${b}` as TextKey)}
              disabled={locked}
              onClick={() => addBlock(b)}
            >
              <ClayBlock b={b} size={30} />
            </button>
          ))}
        </div>
        <div className="nav-controls">
          <button
            type="button"
            className="hud-button"
            data-testid="nav-run"
            disabled={locked || state.program.every((b) => b === null)}
            onClick={start}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M7 5l12 7-12 7z" fill="currentColor" />
            </svg>{' '}
            {t('puzzle.nav.run')}
          </button>
          <button
            type="button"
            className="hud-button"
            aria-pressed={speed === 2}
            data-testid="nav-speed"
            onClick={() => setSpeed(speed === 1 ? 2 : 1)}
          >
            {t('puzzle.nav.speed', { n: speed })}
          </button>
        </div>
        {!running && state.lastRun && state.lastRun.outcome !== 'goal' && (
          <p
            className="not-yet"
            role="status"
            data-testid="nav-result"
            data-outcome={state.lastRun.outcome}
            data-fail-slot={state.lastRun.failSlot ?? ''}
          >
            {t(state.lastRun.outcome === 'crash' ? 'puzzle.nav.crash' : 'puzzle.nav.short', {
              n: (state.lastRun.failSlot ?? 0) + 1,
            })}
          </p>
        )}
      </div>
    </div>
  );
}

/** Two made-up blocks drop into slots and a sleigh steps and turns on an empty grid. */
export function MechanicLoop() {
  return (
    <div className="nav-loop" aria-hidden="true">
      <div className="nav-loop-prog">
        <span className="nav-slot">
          <ClayBlock b="F" />
        </span>
        <span className="nav-slot nav-loop-second">
          <ClayBlock b="L" />
        </span>
      </div>
      <svg viewBox="0 0 200 200" width="110" height="110">
        <rect
          x="2"
          y="2"
          width="196"
          height="196"
          rx="12"
          fill="#eef4f8"
          stroke="#1d1d1f"
          strokeWidth="3"
        />
        <g className="nav-loop-sleigh">
          {/* The turn swaps in the west-facing sprite rather than rotating a lit one. */}
          <g className="nav-loop-north">
            <ClaySleigh heading={0} />
          </g>
          <g className="nav-loop-west">
            <ClaySleigh heading={3} />
          </g>
        </g>
      </svg>
    </div>
  );
}
