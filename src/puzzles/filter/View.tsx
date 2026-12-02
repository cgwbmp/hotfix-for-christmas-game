import { useId, useState } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import { Clay } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import { wrongCount, type Bin, type FilterAction, type FilterState, type Packet } from './logic';
import { DECOR, STAGE } from './stage';
import '../shared.css';
import './filter.css';

export const SHAPE_PATH: Record<Packet['shape'], string> = {
  square: 'M14 14h72v72H14z',
  circle: 'M50 12a38 38 0 1 0 0.01 0z',
  triangle: 'M50 10L90 86H10z',
};

function Icon({ icon }: { icon: Packet['icon'] }) {
  const s = {
    fill: '#fffaf0',
    stroke: '#1d1d1f',
    strokeWidth: 4,
    strokeLinejoin: 'round' as const,
  };
  if (icon === 'star')
    return <path d="M50 34l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z" {...s} />;
  if (icon === 'bell')
    return <path d="M38 64c3-4 3-9 3-15a9 9 0 0 1 18 0c0 6 0 11 3 15zM46 68h8" {...s} />;
  return (
    <path
      d="M50 34v32M36 42l28 16M64 42L36 58"
      fill="none"
      stroke="#1d1d1f"
      strokeWidth="5"
      strokeLinecap="round"
    />
  );
}

const SHAPE_SPRITES = {
  square: 'filter/square',
  circle: 'filter/circle',
  triangle: 'filter/triangle',
} as const;

/**
 * A packet (T-059): a white clay shape, with the MVP's colours, stripes, picture and outline
 * multiplied over it as crisp vector, so the clay shading shows through every colour.
 */
export function PacketGlyph({ p, decor }: { p: Packet; decor: string }) {
  return (
    <span className="packet-glyph">
      <Clay id={SHAPE_SPRITES[p.shape]} />
      <PacketPaint p={p} decor={decor} />
    </span>
  );
}

function PacketPaint({ p, decor }: { p: Packet; decor: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern
          id={id}
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="14" height="14" fill={decor} />
          <rect width="7" height="14" fill="#1d1d1f" opacity="0.7" />
        </pattern>
      </defs>
      <path
        d={SHAPE_PATH[p.shape]}
        fill={p.pattern === 'striped' ? `url(#${id})` : decor}
        stroke="#1d1d1f"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* The picture is one of the three features: drawn large. Triangles sit it lower. */}
      <g
        transform={`translate(50 ${p.shape === 'triangle' ? 60 : 50}) scale(1.4) translate(-50 -50)`}
      >
        <Icon icon={p.icon} />
      </g>
    </svg>
  );
}

/** The MVP bin icons (heart, coal); also the source of their clay sprites. */
export function BinSvg({ bin }: { bin: Bin }) {
  return bin === 'nice' ? (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
        fill="#c8322b"
        stroke="#1d1d1f"
        strokeWidth="1.8"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d="M5 15l3-7 5 1 4-3 3 6-3 6H8z"
        fill="#3a3a3a"
        stroke="#1d1d1f"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BinIcon({ bin }: { bin: Bin }) {
  return (
    <Clay id={bin === 'nice' ? 'filter/nice' : 'filter/naughty'} size={24}>
      <BinSvg bin={bin} />
    </Clay>
  );
}

function usePacketLabel() {
  const t = useT();
  return (p: Packet) =>
    t('puzzle.filter.packet', {
      shape: t(`puzzle.filter.${p.shape}` as TextKey),
      pattern: t(`puzzle.filter.${p.pattern}` as TextKey),
      icon: t(`puzzle.filter.${p.icon}` as TextKey),
    });
}

export function View({ state, dispatch, solved }: PuzzleViewProps<FilterState, FilterAction>) {
  const t = useT();
  const label = usePacketLabel();
  const [selected, setSelected] = useState<number | null>(null);
  const unsorted = STAGE.items.map((_, i) => i).filter((i) => state.placed[i] === null);
  const allPlaced = unsorted.length === 0;

  const putIn = (bin: Bin) => {
    if (selected === null || solved) return;
    dispatch({ type: 'place', item: selected, bin });
    playSfx('bin');
    setSelected(null);
  };

  const binColumn = (bin: Bin) => (
    <section className={`filter-bin bin-${bin}`} aria-label={t(`puzzle.filter.${bin}`)}>
      <button
        type="button"
        className="filter-bin-head"
        data-testid={`bin-${bin}`}
        disabled={solved || selected === null}
        onClick={() => putIn(bin)}
        aria-label={t('puzzle.filter.putIn', { bin: t(`puzzle.filter.${bin}`) })}
      >
        <BinIcon bin={bin} />
        <span>{t(`puzzle.filter.${bin}`)}</span>
      </button>
      <div className="filter-row" aria-label={t('puzzle.filter.examples')} role="list">
        {STAGE.examples.map((e, i) =>
          e.bin === bin ? (
            <div key={i} className="packet example" role="listitem" aria-label={label(e.packet)}>
              <PacketGlyph p={e.packet} decor={DECOR[i % DECOR.length]!} />
            </div>
          ) : null,
        )}
      </div>
      <div className="filter-row yours" role="group" aria-label={t('puzzle.filter.yours')}>
        {STAGE.items.map((p, i) =>
          state.placed[i] === bin ? (
            <button
              key={i}
              type="button"
              className={`packet mine ${selected === i ? 'is-selected' : ''}`}
              data-testid={`packet-${i}`}
              data-bin={bin}
              aria-label={label(p)}
              aria-pressed={selected === i}
              disabled={solved}
              onClick={() => setSelected(selected === i ? null : i)}
            >
              <PacketGlyph p={p} decor={DECOR[(i + 3) % DECOR.length]!} />
            </button>
          ) : null,
        )}
      </div>
    </section>
  );

  return (
    <div className="board filter-board">
      <div className="filter-bins">
        {binColumn('nice')}
        {binColumn('naughty')}
      </div>
      <div className="filter-bottom">
        <div className="filter-row unsorted" role="group" aria-label={t('puzzle.filter.unsorted')}>
          {unsorted.map((i) => (
            <button
              key={i}
              type="button"
              className={`packet mine ${selected === i ? 'is-selected' : ''}`}
              data-testid={`packet-${i}`}
              data-bin=""
              aria-label={label(STAGE.items[i]!)}
              aria-pressed={selected === i}
              disabled={solved}
              onClick={() => setSelected(selected === i ? null : i)}
            >
              <PacketGlyph p={STAGE.items[i]!} decor={DECOR[(i + 3) % DECOR.length]!} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="hud-button"
          data-testid="filter-check"
          disabled={!allPlaced || solved}
          onClick={() => {
            dispatch({ type: 'check' });
            if (wrongCount(STAGE, state) > 0) playSfx('notYet');
          }}
        >
          {t('puzzle.filter.check')}
        </button>
        {state.wrong !== null && state.wrong > 0 && (
          <span
            className="not-yet"
            role="status"
            data-testid="filter-wrong"
            data-wrong={state.wrong}
          >
            {t('puzzle.filter.wrong', { count: state.wrong })}
          </span>
        )}
      </div>
    </div>
  );
}

/** A made-up packet is picked up and dropped into a bin. Not a hint at the rule. */
export function MechanicLoop() {
  return (
    <div className="filter-loop" aria-hidden="true">
      <div className="filter-loop-packet">
        <PacketGlyph p={{ shape: 'circle', pattern: 'plain', icon: 'bell' }} decor="#cfe8f3" />
      </div>
      <div className="filter-loop-bin">
        <BinIcon bin="nice" />
        <BinIcon bin="naughty" />
      </div>
    </div>
  );
}
