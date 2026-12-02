import { useState } from 'react';
import { playSfx } from '../../audio/sfx';
import type { TextKey } from '../../i18n/translate';
import { useT } from '../../i18n/useT';
import { Clay } from '../../ui/Clay';
import type { PuzzleViewProps } from '../types';
import { ChildIcon, GiftIcon } from './icons';
import { apply, isFull, isSolved, type GiftAction, type GiftState } from './logic';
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

/** Clay children and gifts (T-059), by index; the MVP icons are their fallback. */
const CHILD_SPRITES = [
  'gift-list/child-0',
  'gift-list/child-1',
  'gift-list/child-2',
  'gift-list/child-3',
  'gift-list/child-4',
  'gift-list/child-5',
] as const;
const GIFT_SPRITES = [
  'gift-list/gift-0',
  'gift-list/gift-1',
  'gift-list/gift-2',
  'gift-list/gift-3',
  'gift-list/gift-4',
  'gift-list/gift-5',
] as const;

function Child({ child, size }: { child: number; size: number }) {
  return (
    <Clay id={CHILD_SPRITES[child]!} size={size}>
      <Svg size={size}>
        <ChildIcon child={child} />
      </Svg>
    </Clay>
  );
}

function Gift({ gift, size }: { gift: number; size: number }) {
  return (
    <Clay id={GIFT_SPRITES[gift]!} size={size}>
      <Svg size={size}>
        <GiftIcon gift={gift} />
      </Svg>
    </Clay>
  );
}

/** The red ✘ badge of a "no" clue; also the source of its clay sprite. */
export function CrossBadge() {
  return (
    <g>
      <circle cx="50" cy="50" r="40" fill="#c8322b" stroke="#1d1d1f" strokeWidth="6" />
      <path d="M32 32l36 36M68 32L32 68" stroke="#fffaf0" strokeWidth="12" strokeLinecap="round" />
    </g>
  );
}

/** The green ✔ badge of a "yes" clue; also the source of its clay sprite. */
export function CheckBadge() {
  return (
    <g>
      <circle cx="50" cy="50" r="40" fill="#2f6b3a" stroke="#1d1d1f" strokeWidth="6" />
      <path
        d="M30 52l14 14 26-30"
        fill="none"
        stroke="#fffaf0"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Cross() {
  return (
    <Clay id="gift-list/no" size={26}>
      <Svg size={26}>
        <CrossBadge />
      </Svg>
    </Clay>
  );
}

function Check() {
  return (
    <Clay id="gift-list/yes" size={26}>
      <Svg size={26}>
        <CheckBadge />
      </Svg>
    </Clay>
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
        <Child child={card.child} size={36} />
        {card.type === 'yes' ? <Check /> : <Cross />}
        {card.gifts.map((g) => (
          <Gift key={g} gift={g} size={30} />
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
      const a: GiftAction = { type: 'place', gift: selected, child };
      dispatch(a);
      playSfx('drop');
      const next = apply(state, a);
      if (isFull(next) && !isSolved(STAGE, next)) playSfx('notYet');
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

  /** Keyboard (T-080): Delete or Backspace on a child takes their gift back to the tray. */
  const takeBack = (e: React.KeyboardEvent, child: number) => {
    if (solved || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
    e.preventDefault();
    if (state.assign[child] === null || state.assign[child] === undefined) return;
    dispatch({ type: 'clear', child });
    playSfx('pickup');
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
            onKeyDown={(e) => takeBack(e, child)}
            disabled={solved}
          >
            <Child child={child} size={64} />
            <span className="gift-slot">{gift !== null && <Gift gift={gift} size={40} />}</span>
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
            <Gift gift={g} size={44} />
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
        <Child child={3} size={72} />
      </div>
      <div className="gift-loop-gift">
        <Gift gift={3} size={44} />
      </div>
    </div>
  );
}
