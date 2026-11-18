import { useState } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import type { PuzzleViewProps } from '../types';
import { ChildIcon, GiftIcon } from './icons';
import { isFull, type GiftAction, type GiftState } from './logic';
import { CARDS, STAGE, type ClueCard } from './stage';
import '../shared.css';
import './gift-list.css';

function Svg({ children, size = 36 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {children}
    </svg>
  );
}

function Cross() {
  return (
    <Svg size={26}>
      <circle cx="50" cy="50" r="40" fill="#c8322b" stroke="#1d1d1f" strokeWidth="6" />
      <path d="M32 32l36 36M68 32L32 68" stroke="#fffaf0" strokeWidth="12" strokeLinecap="round" />
    </Svg>
  );
}

function Check() {
  return (
    <Svg size={26}>
      <circle cx="50" cy="50" r="40" fill="#2f6b3a" stroke="#1d1d1f" strokeWidth="6" />
      <path
        d="M30 52l14 14 26-30"
        fill="none"
        stroke="#fffaf0"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** One card per child: the child, ✔ or ✘, and the gifts. */
function ClueCardView({ card, index }: { card: ClueCard; index: number }) {
  const t = useT();
  return (
    // Pictures only; the sentence is kept for screen readers.
    <li
      className={`clue-card clue-${card.type}`}
      data-testid={`clue-${index}`}
      aria-label={t(`puzzle.gift.clue${index}` as TextKey)}
    >
      <span className="clue-pics" aria-hidden="true">
        <Svg>
          <ChildIcon child={card.child} />
        </Svg>
        {card.type === 'yes' ? <Check /> : <Cross />}
        {card.gifts.map((g) => (
          <Svg key={g} size={30}>
            <GiftIcon gift={g} />
          </Svg>
        ))}
      </span>
    </li>
  );
}

export function View({ state, dispatch, solved }: PuzzleViewProps<GiftState, GiftAction>) {
  const t = useT();
  const [selected, setSelected] = useState<number | null>(null);
  const tray = STAGE.solution.map((_, g) => g).filter((g) => !state.assign.includes(g));
  const notYet = isFull(state) && !solved;

  const pickChild = (child: number) => {
    if (solved) return;
    if (selected !== null) {
      dispatch({ type: 'place', gift: selected, child });
      playSfx('place');
      setSelected(null);
    } else {
      const held = state.assign[child];
      if (held === null || held === undefined) return;
      setSelected(held);
      playSfx('pickup');
    }
  };

  const pickGift = (gift: number) => {
    if (solved) return;
    setSelected(selected === gift ? null : gift);
    playSfx('pickup');
  };

  const returnToTray = () => {
    if (selected === null) return;
    const child = state.assign.indexOf(selected);
    if (child >= 0) dispatch({ type: 'clear', child });
    setSelected(null);
  };

  return (
    <div className="board gift-board">
      <ul className="clue-list" aria-label={t('puzzle.gift.clues')}>
        {CARDS.map((card, i) => (
          <ClueCardView key={i} card={card} index={i} />
        ))}
      </ul>
      <div className="gift-children">
        {state.assign.map((gift, child) => (
          <button
            key={child}
            type="button"
            className={`gift-child ${gift !== null && gift === selected ? 'is-selected' : ''}`}
            data-testid={`child-${child}`}
            data-gift={gift ?? ''}
            aria-label={`${t(`puzzle.gift.child${child}` as TextKey)}${gift !== null ? `: ${t(`puzzle.gift.gift${gift}` as TextKey)}` : ''}`}
            onClick={() => pickChild(child)}
            disabled={solved}
          >
            <Svg size={64}>
              <ChildIcon child={child} />
            </Svg>
            <span className="gift-slot">
              {gift !== null && (
                <Svg size={40}>
                  <GiftIcon gift={gift} />
                </Svg>
              )}
            </span>
          </button>
        ))}
      </div>
      <div
        className="gift-tray"
        role="group"
        aria-label={t('puzzle.gift.tray')}
        onClick={(e) => e.target === e.currentTarget && returnToTray()}
      >
        {tray.map((g) => (
          <button
            key={g}
            type="button"
            className={`gift-item ${selected === g ? 'is-selected' : ''}`}
            data-testid={`gift-${g}`}
            aria-label={t(`puzzle.gift.gift${g}` as TextKey)}
            aria-pressed={selected === g}
            disabled={solved}
            onClick={() => pickGift(g)}
          >
            <Svg size={44}>
              <GiftIcon gift={g} />
            </Svg>
          </button>
        ))}
        {notYet && (
          <span className="not-yet" role="status" data-testid="not-yet">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <path
                d="M12 7v6M12 16v1"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            {t('puzzle.notYet')}
          </span>
        )}
      </div>
    </div>
  );
}

/** A gift hops from the tray onto a child, then back. Uses a made-up pairing. */
export function MechanicLoop() {
  return (
    <div className="gift-loop" aria-hidden="true">
      <div className="gift-loop-child">
        <Svg size={72}>
          <ChildIcon child={3} />
        </Svg>
      </div>
      <div className="gift-loop-gift">
        <Svg size={44}>
          <GiftIcon gift={3} />
        </Svg>
      </div>
    </div>
  );
}
