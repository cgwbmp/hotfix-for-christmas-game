import { useRef } from 'react';
import { playSfx } from '../../audio/sfx';
import { useT } from '../../i18n/useT';
import { Clay, preloadSprites } from '../../ui/Clay';
import { usePuzzleKeys } from '../keyboard';
import type { PuzzleViewProps } from '../types';
import { houseCount, neighbours, type RouteAction, type RouteState } from './logic';
import { STAGE } from './stage';
import '../shared.css';
import './route.css';

preloadSprites(['route/house-visited']);

/** The MVP house, without its visited check; also the source of its clay sprites. */
export function HouseSvg({ visited }: { visited: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <path
        d="M20 48L50 22l30 26v32H20z"
        fill={visited ? '#f2c94c' : '#fffaf0'}
        stroke="#1d1d1f"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <rect
        x="42"
        y="58"
        width="16"
        height="22"
        fill={visited ? '#c8322b' : '#d8c9a6'}
        stroke="#1d1d1f"
        strokeWidth="4"
      />
    </svg>
  );
}

/** A clay house; a visited one also gets the check, a crisp vector mark that needs no colour. */
function House({ visited }: { visited: boolean }) {
  return (
    <span className="route-piece">
      <Clay id={visited ? 'route/house-visited' : 'route/house'}>
        <HouseSvg visited={visited} />
      </Clay>
      {visited && (
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path
            d="M62 30l7 7 14-14"
            fill="none"
            stroke="#2f6b3a"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

/** The stable (the start); also the source of its clay sprite. */
export function StableSvg() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <path
        d="M14 46L50 18l36 28v36H14z"
        fill="#c8322b"
        stroke="#1d1d1f"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M36 82V56h28v26M36 56l28 26M64 56L36 82"
        fill="none"
        stroke="#fffaf0"
        strokeWidth="5"
      />
    </svg>
  );
}

function Stable() {
  return (
    <Clay id="route/stable">
      <StableSvg />
    </Clay>
  );
}

/** Trees blocking a cell; also the source of their clay sprite. */
export function TreesSvg() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <path
        d="M34 14l18 30H40l16 24H12l16-24H16z"
        fill="#2f6b3a"
        stroke="#1d1d1f"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M68 30l14 24h-9l13 20H52l13-20h-9z"
        fill="#24532d"
        stroke="#1d1d1f"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Trees() {
  return (
    <Clay id="route/trees">
      <TreesSvg />
    </Clay>
  );
}

export function View({ state, dispatch, solved }: PuzzleViewProps<RouteState, RouteAction>) {
  const t = useT();
  const drawing = useRef(false);
  const path = state.path;
  const end = path[path.length - 1]!;

  const step = (cell: number) => {
    if (solved) return;
    if (path.includes(cell)) {
      if (cell !== end) {
        dispatch({ type: 'rewind', cell });
        playSfx('undo');
      }
    } else if (neighbours(STAGE, end).includes(cell)) {
      dispatch({ type: 'extend', cell });
      playSfx('step', { variation: 0.3 });
    }
  };

  // Backspace undoes one step (T-080), as dragging back onto the previous house does.
  usePuzzleKeys((e) => {
    if (e.key !== 'Backspace') return false;
    const back = path[path.length - 2];
    if (back !== undefined && !solved) {
      dispatch({ type: 'rewind', cell: back });
      playSfx('undo');
    }
    return true;
  });

  const cellAt = (e: React.PointerEvent) => {
    const el = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-route-cell]');
    return el ? Number(el.dataset.routeCell) : null;
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const cell = cellAt(e);
    if (cell === null) return;
    // Dragging back onto the previous house undoes one step.
    if (path.length > 1 && cell === path[path.length - 2]) {
      dispatch({ type: 'rewind', cell });
      playSfx('undo');
    } else if (!path.includes(cell)) step(cell);
  };

  const center = (i: number) =>
    [(i % STAGE.cols) * 100 + 50, Math.floor(i / STAGE.cols) * 100 + 50] as const;
  const segments = path.slice(1).map((cell, k) => [center(path[k]!), center(cell)] as const);

  return (
    <div className="board route-board" data-testid="route-board" data-length={path.length}>
      <div className="route-progress" role="status">
        {t('puzzle.route.progress', { n: path.length - 1, total: houseCount(STAGE) - 1 })}
      </div>
      <div
        className="route-grid"
        style={{
          gridTemplateColumns: `repeat(${STAGE.cols}, var(--tile))`,
          gridTemplateRows: `repeat(${STAGE.rows}, var(--tile))`,
        }}
        onPointerDown={(e) => {
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          // A press extends to a neighbour or rewinds to a visited house.
          const cell = cellAt(e);
          if (cell !== null) step(cell);
        }}
        onPointerMove={onMove}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      >
        {Array.from({ length: STAGE.cols * STAGE.rows }, (_, i) => {
          const row = Math.floor(i / STAGE.cols) + 1;
          const col = (i % STAGE.cols) + 1;
          if (STAGE.blocked.includes(i)) {
            return (
              <div
                key={i}
                className="route-cell is-tree"
                role="img"
                aria-label={t('puzzle.route.tree')}
              >
                <Trees />
              </div>
            );
          }
          const order = path.indexOf(i);
          const isStart = i === STAGE.start;
          return (
            <button
              key={i}
              type="button"
              className={`route-cell ${order >= 0 ? 'is-visited' : ''} ${i === end ? 'is-end' : ''}`}
              data-route-cell={i}
              data-testid={`house-${i}`}
              data-order={order}
              aria-label={
                isStart
                  ? t('puzzle.route.stable')
                  : t(order >= 0 ? 'puzzle.route.houseVisited' : 'puzzle.route.house', {
                      row,
                      col,
                      n: order,
                    })
              }
              disabled={solved}
              onClick={(e) => {
                // Pointer drawing already handled this cell; keyboard and plain taps land here.
                if (e.detail === 0) step(i);
              }}
            >
              {isStart ? <Stable /> : <House visited={order >= 0} />}
            </button>
          );
        })}
        <svg
          className="route-line"
          viewBox={`0 0 ${STAGE.cols * 100} ${STAGE.rows * 100}`}
          aria-hidden="true"
        >
          <defs>
            <marker
              id="route-arrow"
              viewBox="0 0 10 10"
              refX="5"
              refY="5"
              markerWidth="3"
              markerHeight="3"
              orient="auto"
            >
              <path d="M0 0L10 5L0 10z" fill="#1d1d1f" />
            </marker>
          </defs>
          {segments.map(([a, b], k) => (
            <line
              key={`o${k}`}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke="#1d1d1f"
              strokeWidth="22"
              strokeLinecap="round"
            />
          ))}
          {segments.map(([a, b], k) => (
            <line
              key={`i${k}`}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke="#d4a634"
              strokeWidth="12"
              strokeLinecap="round"
            />
          ))}
          {segments.map(([a, b], k) => (
            <line
              key={`m${k}`}
              x1={a[0]}
              y1={a[1]}
              x2={(a[0] + b[0]) / 2}
              y2={(a[1] + b[1]) / 2}
              stroke="transparent"
              strokeWidth="1"
              markerEnd="url(#route-arrow)"
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

/** A path steps across three houses of an empty 3×1 strip, then rewinds. Not the stage. */
export function MechanicLoop() {
  return (
    <div className="route-loop" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`route-loop-cell route-loop-${i}`}>
          {i === 0 ? <Stable /> : <House visited={false} />}
        </div>
      ))}
      <div className="route-loop-line" />
    </div>
  );
}
