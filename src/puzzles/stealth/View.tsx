import { useRef, useState } from 'react';
import { playSfx } from '../../audio/sfx';
import { useT } from '../../i18n/useT';
import { Clay, preloadSprites } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import { isCrate, trace, type MirrorAction, type MirrorState, type Orientation } from './logic';
import { STAGE } from './stage';
import '../shared.css';
import './stealth.css';

preloadSprites(['stealth/mirror-backslash', 'stealth/sensor-lit']);

/** The MVP mirror; also the source of its clay sprites (one per orientation, so the light stays put). */
export function MirrorSvg({ o }: { o: Orientation }) {
  const d = o === '/' ? 'M22 78L78 22' : 'M22 22L78 78';
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <path d={d} stroke="#1d1d1f" strokeWidth="22" strokeLinecap="round" />
      <path d={d} stroke="#cfe8f3" strokeWidth="12" strokeLinecap="round" />
    </svg>
  );
}

export function MirrorGlyph({ o }: { o: Orientation }) {
  return (
    <Clay id={o === '/' ? 'stealth/mirror-slash' : 'stealth/mirror-backslash'}>
      <MirrorSvg o={o} />
    </Clay>
  );
}

/** The beam's emitter; also the source of its clay sprite. */
export function EmitterSvg() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <rect
        x="8"
        y="26"
        width="60"
        height="48"
        rx="10"
        fill="#2b3a4a"
        stroke="#1d1d1f"
        strokeWidth="6"
      />
      <path
        d="M68 38l24 12-24 12z"
        fill="#f2c94c"
        stroke="#1d1d1f"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A crate; also the source of its clay sprite. */
export function CrateSvg() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <rect
        x="12"
        y="12"
        width="76"
        height="76"
        rx="6"
        fill="#9b6a43"
        stroke="#1d1d1f"
        strokeWidth="6"
      />
      <path d="M12 12l76 76M88 12L12 88" stroke="#5a361d" strokeWidth="6" />
    </svg>
  );
}

/** The sensor's body; also the source of its clay sprites. Its check or ring is drawn on top. */
export function SensorBody({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <rect
        x="18"
        y="20"
        width="64"
        height="56"
        rx="12"
        fill={lit ? '#2f6b3a' : '#8f8f8f'}
        stroke="#1d1d1f"
        strokeWidth="6"
      />
    </svg>
  );
}

type Drag = { index: number; x: number; y: number; moved: boolean; startX: number; startY: number };

export function View({ state, dispatch, solved }: PuzzleViewProps<MirrorState, MirrorAction>) {
  const t = useT();
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const beam = trace(STAGE, state.mirrors);
  const lit = beam.end === 'sensor';
  const mirrorAt = (r: number, c: number) =>
    state.mirrors.findIndex((m) => m?.r === r && m.c === c);
  const tray = state.mirrors.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);

  const startDrag = (index: number, e: React.PointerEvent) => {
    if (solved) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      index,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    });
  };
  const moveDrag = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 10;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
  };
  const endDrag = (e: React.PointerEvent, fromTray: boolean) => {
    if (!drag) return;
    const { index, moved } = drag;
    setDrag(null);
    if (!moved) {
      // A tap: flips a placed mirror, selects a tray mirror.
      if (fromTray) setSelected(selected === index ? null : index);
      else {
        dispatch({ type: 'flip', index });
        playSfx('flip');
      }
      return;
    }
    const target = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-cell]');
    if (target) {
      const [r, c] = target.dataset.cell!.split(',').map(Number) as [number, number];
      dispatch({ type: 'place', index, r, c });
      playSfx('mirror');
    } else if (!fromTray) {
      dispatch({ type: 'remove', index });
      playSfx('pickup');
    }
    setSelected(null);
  };

  /**
   * Keyboard (T-080), for the pieces a pointer moves by press and drag: Enter or Space picks a tray
   * mirror or turns a placed one; Delete or Backspace sends a placed mirror back to the tray.
   * An empty cell is a plain button, so Enter there places the picked mirror (`tapCell`).
   */
  const mirrorKeys = (e: React.KeyboardEvent, index: number, fromTray: boolean) => {
    if (solved) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (fromTray) setSelected(selected === index ? null : index);
      else {
        dispatch({ type: 'flip', index });
        playSfx('flip');
      }
    } else if (!fromTray && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      dispatch({ type: 'remove', index });
      playSfx('pickup');
      setSelected(null);
    }
  };

  const tapCell = (r: number, c: number) => {
    if (solved || selected === null || mirrorAt(r, c) >= 0) return;
    dispatch({ type: 'place', index: selected, r, c });
    playSfx('mirror');
    setSelected(null);
  };

  // Beam polyline in board units: one cell = 100, the emitter column sits at x 0–100.
  const pts = [`0,${STAGE.emitterRow * 100 + 50}`];
  for (const cell of beam.cells) pts.push(`${(cell.c + 1) * 100 + 50},${cell.r * 100 + 50}`);
  const last = beam.cells.at(-1);
  if (last && (beam.end === 'sensor' || beam.end === 'edge' || beam.end === 'crate')) {
    const step = { N: [0, -50], E: [50, 0], S: [0, 50], W: [-50, 0] }[last.out];
    pts.push(
      `${(last.c + 1) * 100 + 50 + step[0]! * (beam.end === 'sensor' ? 2 : 1)},${last.r * 100 + 50 + step[1]! * (beam.end === 'sensor' ? 2 : 1)}`,
    );
  }

  return (
    <div className="board mirror-board" data-testid="mirror-board" data-beam-end={beam.end}>
      <div
        className="mirror-area"
        ref={board}
        style={{ ['--cols' as string]: STAGE.cols + 1, ['--rows' as string]: STAGE.rows + 1 }}
      >
        <div
          className="mirror-emitter"
          style={{ gridRow: STAGE.emitterRow + 1 }}
          aria-hidden="true"
        >
          <Clay id="stealth/emitter">
            <EmitterSvg />
          </Clay>
        </div>
        {Array.from({ length: STAGE.rows }, (_, r) =>
          Array.from({ length: STAGE.cols }, (_, c) => {
            const crate = isCrate(STAGE, r, c);
            const mi = mirrorAt(r, c);
            const m = mi >= 0 ? state.mirrors[mi] : null;
            const style = { gridRow: r + 1, gridColumn: c + 2 };
            if (crate) {
              return (
                <div
                  key={`${r}-${c}`}
                  className="mirror-cell is-crate"
                  style={style}
                  role="img"
                  aria-label={t('puzzle.stealth.crate')}
                >
                  <Clay id="stealth/crate">
                    <CrateSvg />
                  </Clay>
                </div>
              );
            }
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className={`mirror-cell ${m ? 'has-mirror' : ''} ${drag?.index === mi && drag.moved ? 'is-dragging' : ''}`}
                style={style}
                data-cell={`${r},${c}`}
                data-testid={`cell-${r}-${c}`}
                data-mirror={m?.o ?? ''}
                aria-label={t(m ? 'puzzle.stealth.cellMirror' : 'puzzle.stealth.cell', {
                  row: r + 1,
                  col: c + 1,
                })}
                disabled={solved}
                onClick={m ? undefined : () => tapCell(r, c)}
                onPointerDown={m ? (e) => startDrag(mi, e) : undefined}
                onPointerMove={m ? moveDrag : undefined}
                onPointerUp={m ? (e) => endDrag(e, false) : undefined}
                onKeyDown={m ? (e) => mirrorKeys(e, mi, false) : undefined}
              >
                {m && <MirrorGlyph o={m.o} />}
              </button>
            );
          }),
        )}
        <div
          className="mirror-sensor"
          style={{ gridRow: STAGE.rows + 1, gridColumn: STAGE.sensorCol + 2 }}
          role="img"
          aria-label={t(lit ? 'puzzle.stealth.sensorOn' : 'puzzle.stealth.sensorOff')}
          data-testid="sensor"
          data-lit={lit}
        >
          <Clay id={lit ? 'stealth/sensor-lit' : 'stealth/sensor'}>
            <SensorBody lit={lit} />
          </Clay>
          {/* The check or ring tells lit from unlit without colour: crisp vector on the clay. */}
          <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
            {lit ? (
              <path
                d="M32 48l12 12 24-24"
                fill="none"
                stroke="#fffaf0"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <circle cx="50" cy="48" r="12" fill="none" stroke="#fffaf0" strokeWidth="8" />
            )}
          </svg>
        </div>
        <svg
          className="mirror-beam"
          viewBox={`0 0 ${(STAGE.cols + 1) * 100} ${STAGE.rows * 100 + 60}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={pts.join(' ')}
            fill="none"
            stroke="#1d1d1f"
            strokeWidth="18"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity="0.35"
          />
          <polyline
            points={pts.join(' ')}
            fill="none"
            stroke="#f2c94c"
            strokeWidth="10"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            className="beam-flow"
            points={pts.join(' ')}
            fill="none"
            stroke="#c8322b"
            strokeWidth="4"
            strokeDasharray="10 14"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="mirror-tray" role="group" aria-label={t('puzzle.stealth.tray')} data-tray>
        {tray.map((i) => (
          <button
            key={i}
            type="button"
            className={`mirror-tray-item ${selected === i ? 'is-selected' : ''}`}
            data-testid={`tray-mirror-${i}`}
            aria-label={t('puzzle.stealth.mirror')}
            aria-pressed={selected === i}
            disabled={solved}
            onPointerDown={(e) => startDrag(i, e)}
            onPointerMove={moveDrag}
            onPointerUp={(e) => endDrag(e, true)}
            onKeyDown={(e) => mirrorKeys(e, i, true)}
          >
            <MirrorGlyph o="/" />
          </button>
        ))}
      </div>
      {drag?.moved && (
        <div className="mirror-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <MirrorGlyph o={state.mirrors[drag.index]?.o ?? '/'} />
        </div>
      )}
    </div>
  );
}

/** A mirror is set down on an empty grid, then tapped to flip. No crates, no sensor: not the solution. */
export function MechanicLoop() {
  return (
    <div className="mirror-loop" aria-hidden="true">
      <div className="mirror-loop-cell">
        <div className="mirror-loop-a">
          <MirrorGlyph o="/" />
        </div>
        <div className="mirror-loop-b">
          <MirrorGlyph o="\" />
        </div>
      </div>
    </div>
  );
}
