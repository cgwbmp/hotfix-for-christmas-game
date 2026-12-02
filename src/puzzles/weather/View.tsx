import { useState } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import { Clay } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import {
  charge,
  fits,
  type Battery,
  type Connector,
  type WeatherAction,
  type WeatherState,
} from './logic';
import { STAGE } from './stage';
import '../shared.css';
import './weather.css';

export function Plug({ c, size = 18 }: { c: Connector; size?: number }) {
  const s = { fill: '#1d1d1f' };
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
      {c === 'round' && <circle cx="10" cy="10" r="7" {...s} />}
      {c === 'square' && <rect x="3" y="3" width="14" height="14" {...s} />}
      {c === 'triangle' && <path d="M10 2l8 15H2z" {...s} />}
    </svg>
  );
}

/** The battery's clay cell (T-059); also the source of its sprite. Plug, number and pips sit on it. */
export function BatteryCellSvg() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect
        x="6"
        y="8"
        width="136"
        height="94"
        rx="20"
        fill="#b9e0a5"
        stroke="#1d1d1f"
        strokeWidth="5"
      />
      <rect
        x="140"
        y="38"
        width="14"
        height="34"
        rx="5"
        fill="#d4a634"
        stroke="#1d1d1f"
        strokeWidth="4"
      />
    </svg>
  );
}

export function BatteryGlyph({ b }: { b: Battery }) {
  return (
    <span className="battery-glyph">
      <Clay id="weather/battery" className="battery-clay" />
      <Plug c={b.connector} size={16} />
      <span className="battery-body">
        <strong>{b.value}</strong>
        <span className="pips">
          {Array.from({ length: b.value }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      </span>
    </span>
  );
}

export function View({ state, dispatch, solved }: PuzzleViewProps<WeatherState, WeatherAction>) {
  const t = useT();
  const [selected, setSelected] = useState<number | null>(null);
  const [refused, setRefused] = useState<number | null>(null);
  const tray = STAGE.batteries.map((_, i) => i).filter((i) => state.assign[i] === null);
  const name = (c: Connector) => t(`puzzle.weather.${c}` as TextKey);

  const tapLine = (line: number) => {
    if (selected === null || solved) return;
    if (!fits(STAGE, selected, line)) {
      setRefused(line);
      playSfx('bonk');
      setTimeout(() => setRefused(null), 400);
      return;
    }
    dispatch({ type: 'place', battery: selected, line });
    playSfx('snap');
    setSelected(null);
  };

  const batteryButton = (i: number) => {
    const b = STAGE.batteries[i]!;
    return (
      <button
        key={i}
        type="button"
        className={`battery ${selected === i ? 'is-selected' : ''}`}
        data-testid={`battery-${i}`}
        data-line={state.assign[i] ?? ''}
        aria-label={t('puzzle.weather.battery', { value: b.value, connector: name(b.connector) })}
        aria-pressed={selected === i}
        disabled={solved}
        onClick={() => {
          if (state.assign[i] !== null && selected === null) {
            dispatch({ type: 'unplace', battery: i });
            playSfx('pickup');
          } else setSelected(selected === i ? null : i);
        }}
      >
        <BatteryGlyph b={b} />
      </button>
    );
  };

  return (
    <div className="board weather-board">
      {STAGE.lines.map((line, li) => {
        const current = charge(STAGE, state, li);
        const over = current > line.target;
        const exact = current === line.target;
        return (
          <div
            key={li}
            className={`weather-line ${refused === li ? 'is-refused' : ''}`}
            data-testid={`line-${li}`}
            data-charge={current}
          >
            <button
              type="button"
              className="weather-socket"
              data-testid={`line-target-${li}`}
              aria-label={`${t('puzzle.weather.line', { n: li + 1, current, target: line.target })}. ${t('puzzle.weather.accepts', { a: name(line.accepts[0]!), b: name(line.accepts[1]!) })}`}
              disabled={solved}
              onClick={() => tapLine(li)}
            >
              {line.accepts.map((c) => (
                <Plug key={c} c={c} />
              ))}
            </button>
            <div className="weather-slots" onClick={() => tapLine(li)}>
              {STAGE.batteries.map((_, i) => (state.assign[i] === li ? batteryButton(i) : null))}
            </div>
            <div className="weather-gauge" aria-hidden="true">
              <div
                className="gauge-ticks"
                style={{ ['--n' as string]: Math.max(line.target, current) }}
              >
                {Array.from({ length: Math.max(line.target, current) }, (_, k) => (
                  <span
                    key={k}
                    className={`${k < current ? 'on' : ''} ${k >= line.target ? 'over' : ''}`}
                  />
                ))}
              </div>
              <span className="gauge-num">
                {current}/{line.target}
              </span>
              {exact && (
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  role="img"
                  aria-label={t('puzzle.weather.exact')}
                >
                  <circle cx="12" cy="12" r="11" fill="#2f6b3a" />
                  <path
                    d="M6 12l4 4 8-8"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              {over && (
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  role="img"
                  aria-label={t('puzzle.weather.over')}
                >
                  <path d="M12 2l10 18H2z" fill="#c8322b" stroke="#1d1d1f" strokeWidth="1.5" />
                  <path d="M12 9v5M12 17v1" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              )}
            </div>
          </div>
        );
      })}
      <div className="weather-tray" role="group" aria-label={t('puzzle.weather.tray')}>
        {tray.map(batteryButton)}
      </div>
    </div>
  );
}

/** A made-up battery clicks into a line and its gauge fills. */
export function MechanicLoop() {
  return (
    <div className="weather-loop" aria-hidden="true">
      <div className="weather-loop-battery">
        <BatteryGlyph b={{ value: 2, connector: 'round' }} />
      </div>
      <div className="weather-loop-line">
        <Plug c="round" />
        <div className="weather-loop-fill" />
      </div>
    </div>
  );
}
