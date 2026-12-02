import { useMemo } from 'react';
import { playSfx } from '../../audio/sfx';
import { useT } from '../../i18n/useT';
import { Clay, preloadSprites } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import {
  BASE_MASK,
  E,
  N,
  S,
  W,
  engineIndex,
  mask,
  powered,
  rotatable,
  type EngineAction,
  type EngineState,
} from './logic';
import { STAGE } from './stage';
import '../shared.css';
import './engine.css';

preloadSprites(['engine/engine-on']);

const ARMS: [number, string][] = [
  [N, 'M50 50 L50 0'],
  [E, 'M50 50 L100 50'],
  [S, 'M50 50 L50 100'],
  [W, 'M50 50 L0 50'],
];

/** A wire tile. Powered: thick gold wire with flowing dashes. Unpowered: hollow outline. */
export function WireTile({ m, live, blocked }: { m: number; live: boolean; blocked?: boolean }) {
  if (blocked) {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <rect x="14" y="14" width="72" height="72" rx="10" fill="#8a7a5c" />
        <path d="M24 24l52 52M76 24L24 76" stroke="#5e5240" strokeWidth="8" strokeLinecap="round" />
      </svg>
    );
  }
  const paths = ARMS.filter(([bit]) => m & bit).map(([, d]) => d);
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      {paths.map((d) => (
        <path key={`o-${d}`} d={d} stroke="#1d1d1f" strokeWidth="26" strokeLinecap="round" />
      ))}
      {paths.map((d) => (
        <path
          key={`i-${d}`}
          d={d}
          stroke={live ? '#f2c94c' : '#fffaf0'}
          strokeWidth="16"
          strokeLinecap="round"
        />
      ))}
      {live &&
        paths.map((d) => (
          <path
            key={`f-${d}`}
            d={d}
            className="wire-flow"
            stroke="#9e2420"
            strokeWidth="6"
            strokeDasharray="8 10"
            strokeLinecap="round"
          />
        ))}
      {paths.length > 0 && (
        <circle
          cx="50"
          cy="50"
          r={live ? 13 : 11}
          fill={live ? '#f2c94c' : '#fffaf0'}
          stroke="#1d1d1f"
          strokeWidth="5"
        />
      )}
    </svg>
  );
}

/** The MVP battery; also the source of its clay sprite (src/debug/capture/sprites.tsx). */
export function Battery({ live }: { live: boolean }) {
  return (
    <svg viewBox="0 0 60 100" aria-hidden="true">
      <rect
        x="6"
        y="18"
        width="40"
        height="64"
        rx="6"
        fill="#2f6b3a"
        stroke="#1d1d1f"
        strokeWidth="4"
      />
      <rect x="46" y="40" width="10" height="20" rx="2" fill="#1d1d1f" />
      <path d="M22 32h8M26 28v8M20 66h12" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
      {live && <circle cx="26" cy="50" r="5" fill="#f2c94c" />}
    </svg>
  );
}

/** The engine's fan: stays vector over the clay body, so it can spin. */
function Fan({ live }: { live: boolean }) {
  return (
    <g className={live ? 'engine-spin' : undefined} style={{ transformOrigin: '36px 50px' }}>
      <circle cx="36" cy="50" r="16" fill="#fffaf0" stroke="#1d1d1f" strokeWidth="4" />
      <path d="M36 36v28M22 50h28" stroke="#1d1d1f" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** The MVP engine body (no fan); also the source of its clay sprites. */
export function EngineBody({ live }: { live: boolean }) {
  return (
    <svg viewBox="0 0 70 100" aria-hidden="true">
      <rect
        x="10"
        y="22"
        width="52"
        height="56"
        rx="10"
        fill={live ? '#c8322b' : '#8f8f8f'}
        stroke="#1d1d1f"
        strokeWidth="4"
      />
      <rect x="0" y="42" width="10" height="16" fill="#1d1d1f" />
    </svg>
  );
}

/** Clay engine body with the vector fan spinning on it. */
function Engine({ live }: { live: boolean }) {
  return (
    <span className="edge-icon edge-piece">
      <Clay id={live ? 'engine/engine-on' : 'engine/engine'}>
        <EngineBody live={live} />
      </Clay>
      <svg viewBox="0 0 70 100" aria-hidden="true">
        <Fan live={live} />
      </svg>
    </span>
  );
}

export function View({ state, dispatch, solved }: PuzzleViewProps<EngineState, EngineAction>) {
  const t = useT();
  const live = useMemo(() => powered(STAGE, state), [state]);
  const engineOn =
    live.has(engineIndex(STAGE)) && (mask(STAGE, state, engineIndex(STAGE)) & E) !== 0;
  return (
    <div className="board engine-board">
      <div className="edge" style={{ gridRow: STAGE.batteryRow + 1 }}>
        <div style={{ marginTop: `calc(${STAGE.batteryRow} * (var(--tile) + 4px))` }}>
          <span className="edge-icon edge-piece">
            <Clay id="engine/battery">
              <Battery live />
            </Clay>
          </span>
        </div>
      </div>
      <div
        className="engine-grid"
        style={{ gridTemplateColumns: `repeat(${STAGE.cols}, var(--tile))` }}
      >
        {STAGE.tiles.map((kind, i) => {
          const m = mask(STAGE, state, i);
          const turnable = rotatable(kind);
          return (
            <button
              key={i}
              type="button"
              className={`tile-button ${turnable ? '' : 'tile-static'}`}
              data-testid={`tile-${i}`}
              data-rotation={state.rotations[i]}
              data-powered={live.has(i)}
              aria-label={t('puzzle.engine.tile', {
                row: Math.floor(i / STAGE.cols) + 1,
                col: (i % STAGE.cols) + 1,
              })}
              aria-pressed={live.has(i)}
              disabled={solved || !turnable}
              onClick={() => {
                dispatch({ type: 'rotate', index: i });
                playSfx('rotate', { variation: 0.3 });
              }}
            >
              <Clay id={turnable ? 'engine/tile' : 'engine/tile-static'} />
              {kind === 'block' ? (
                <Clay id="engine/block">
                  <WireTile m={m} live={false} blocked />
                </Clay>
              ) : (
                <WireTile m={m} live={live.has(i)} />
              )}
            </button>
          );
        })}
      </div>
      <div className="edge">
        <div style={{ marginTop: `calc(${STAGE.engineRow} * (var(--tile) + 4px))` }}>
          <Engine live={engineOn} />
        </div>
      </div>
    </div>
  );
}

/** One corner tile turning a quarter at a time under a tapping finger. Not the solution. */
export function MechanicLoop() {
  return (
    <div className="loop-figure engine-loop" aria-hidden="true">
      <div className="engine-loop-tile">
        <Clay id="engine/tile" />
        <div className="engine-loop-wire">
          <WireTile m={BASE_MASK.corner | S} live={false} />
        </div>
      </div>
      <svg viewBox="0 0 40 40" width="48" height="48" className="loop-arrow">
        <path
          d="M30 20a10 10 0 1 1-4-8"
          fill="none"
          stroke="#1d1d1f"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M27 5l0 9-9 0"
          fill="none"
          stroke="#1d1d1f"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
