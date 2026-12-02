import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { playSfx } from '../audio/sfx';
import { chat } from '../game/chatInstance';
import { endingStore } from '../game/finale';
import { getMessage, type ScriptMessage, type Sender } from '../game/script';
import { useGame } from '../game/useGame';
import type { TextKey } from '../i18n/translate';
import { useT } from '../i18n/useT';
import { Clay, preloadSprites } from '../ui/Clay';
import { PhoneIcon } from '../ui/icons';
import { useFocusTrap } from '../ui/useFocusTrap';
import { AVATAR, AVATAR_BACKGROUND, SENDER_COLOR } from './avatars';
import { MessageText } from './MessageText';
import { previews } from './previewsInstance';
import './phone.css';

// The avatars are small and shown by every preview bubble: fetch them up front.
preloadSprites(Object.values(AVATAR));

/** The system's avatar: a plain gear (T-059), not a person. */
function SystemIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.5l1.6 2.4 2.8-.8.6 2.8 2.8.6-.8 2.8 2.4 1.7-2.4 1.6.8 2.8-2.8.6-.6 2.8-2.8-.8-1.6 2.5-1.7-2.5-2.8.8-.6-2.8-2.8-.6.8-2.8L2.5 12l2.4-1.7-.8-2.8 2.8-.6.6-2.8 2.8.8z"
        fill="#6b6b6b"
        stroke="#1d1d1f"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.4" fill="#f1e3c4" stroke="#1d1d1f" strokeWidth="1.2" />
    </svg>
  );
}

/** A code fragment's card icon: a page with a folded corner and code lines. */
export function FragmentIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M5 2.5h9.5L19 7v14.5H5z"
        fill="#fffaf0"
        stroke="#1d1d1f"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 2.5V7H19"
        fill="#d4a634"
        stroke="#1d1d1f"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M8 11h8M8 14.5h5M8 18h7" stroke="#2f6b3a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** A round chat avatar: the sender's clay portrait, or the system's gear. Decorative. */
function Avatar({ sender }: { sender: Sender }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ background: AVATAR_BACKGROUND[sender], borderColor: SENDER_COLOR[sender] }}
    >
      {sender === 'system' ? <SystemIcon /> : <Clay id={AVATAR[sender]} />}
    </span>
  );
}

function MessageRow({ m }: { m: ScriptMessage }) {
  const t = useT();
  if (m.kind === 'system') {
    return (
      <li className="msg msg-system">
        <MessageText template={t(m.textKey)} />
      </li>
    );
  }
  if (m.kind === 'fragment') {
    return (
      <li className="msg msg-fragment" data-testid={`msg-${m.id}`}>
        <div className="fragment-card">
          <div className="fragment-head">
            <FragmentIcon /> {t('fragment.title')}
          </div>
          <code className="fragment-body">
            <MessageText template={t(m.textKey)} />
          </code>
        </div>
      </li>
    );
  }
  const mine = m.sender === 'mary';
  return (
    <li className={`msg ${mine ? 'msg-mine' : ''}`} data-testid={`msg-${m.id}`}>
      <Avatar sender={m.sender} />
      <div className="bubble">
        <div className="sender" style={{ color: SENDER_COLOR[m.sender] }}>
          {t(`sender.${m.sender}` as TextKey)}
        </div>
        <div className="text">
          <MessageText template={t(m.textKey)} />
        </div>
      </div>
    </li>
  );
}

function Typing() {
  const t = useT();
  const typing = useStore(chat.state, (s) => s.typing);
  if (!typing) return null;
  return (
    <li className="msg msg-typing" aria-live="off">
      <Avatar sender={typing} />
      <div
        className="bubble typing-dots"
        title={t('phone.typing', { name: t(`sender.${typing}` as TextKey) })}
      >
        <span />
        <span />
        <span />
      </div>
    </li>
  );
}

function Thread({ onClose }: { onClose: () => void }) {
  const t = useT();
  const delivered = useGame((s) => s.chat.delivered);
  const list = useRef<HTMLOListElement>(null);
  const box = useRef<HTMLElement>(null);
  // In the forest the open chat is the overlay (walking pauses): Tab stays in it, the phone button
  // and the corner controls (T-080). Over a puzzle, the approve card or the ending card, their trap
  // already includes the phone, so this one stands down. Esc is handled below.
  const noOverlay = useGame((s) => s.session.overlay === null);
  const endingOpen = useStore(endingStore, (s) => s.open);
  useFocusTrap(box, noOverlay && !endingOpen);
  const typing = useStore(chat.state, (s) => s.typing);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [delivered.length, typing]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <section
      ref={box}
      className="phone-thread"
      role="dialog"
      aria-label={t('phone.chatName')}
      data-testid="phone-thread"
      tabIndex={-1}
    >
      <header className="phone-header">
        <span className="chat-members-faces" aria-hidden="true">
          <Avatar sender="santa" />
          <Avatar sender="pip" />
          <Avatar sender="snowall" />
        </span>
        <div>
          <div className="chat-name">{t('phone.chatName')}</div>
          <div className="chat-members">{t('phone.members')}</div>
        </div>
        <button
          type="button"
          className="phone-close"
          aria-label={t('phone.close')}
          onClick={onClose}
          data-testid="phone-close"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      {/* A Tab stop, so the keyboard can scroll a thread taller than the phone (axe, T-089). */}
      <ol className="phone-messages" ref={list} aria-live="polite" tabIndex={0}>
        {delivered.map((id) => {
          const m = getMessage(id);
          return m ? <MessageRow key={id} m={m} /> : null;
        })}
        <Typing />
      </ol>
    </section>
  );
}

export function Phone() {
  const t = useT();
  const open = useGame((s) => s.session.phoneOpen);
  const setPhoneOpen = useGame((s) => s.setPhoneOpen);
  // Only the player's own taps click; the story opening or closing the phone stays quiet.
  const root = useRef<HTMLDivElement>(null);
  const setOpen = (o: boolean) => {
    playSfx('click');
    // Opened from the phone's own focused button or bubble (T-080), focus follows into the thread:
    // onto its box, not its close button, so a held Enter cannot close it again. When the story
    // opens the chat, focus stays where it is.
    const follow = o && !!document.activeElement?.closest('.phone');
    setPhoneOpen(o);
    if (follow)
      setTimeout(() =>
        root.current?.querySelector<HTMLElement>('.phone-thread')?.focus({ preventScroll: true }),
      );
  };
  const delivered = useGame((s) => s.chat.delivered.length);
  const current = useStore(previews, (s) => s.current);
  const buzz = useStore(previews, (s) => s.buzz);
  const readCount = useStore(previews, (s) => s.readCount);
  const unread = open ? 0 : Math.max(0, delivered - readCount);
  const iconRef = useRef<HTMLButtonElement>(null);
  const inPuzzle = useGame((s) => s.session.overlay !== null);
  // Screen readers hear a new message as its preview appears, politely, except over a puzzle: there
  // the board's own status lines (and Dancer's bells) need quiet, the dialog reads Pip's goal as it
  // opens, and the whole chat is one Tab away (T-080, ADR 0019).
  const quiet = useGame((s) => s.session.overlay?.kind === 'puzzle');

  useEffect(() => {
    if (buzz === 0) return;
    const el = iconRef.current;
    if (!el) return;
    el.classList.remove('buzz');
    void el.offsetWidth;
    el.classList.add('buzz');
  }, [buzz]);

  const close = () => {
    setOpen(false);
    iconRef.current?.focus();
  };

  return (
    <div className="phone" data-testid="phone" ref={root}>
      {open && <Thread onClose={close} />}
      <p className="sr-only" aria-live="polite" data-testid="phone-announce">
        {!open && current && !quiet && (
          <>
            {t(
              current.kind === 'fragment'
                ? 'fragment.title'
                : (`sender.${current.sender}` as TextKey),
            )}
            {': '}
            <MessageText template={t(current.textKey)} />
          </>
        )}
      </p>
      {!open && current && (
        <button
          type="button"
          className={`phone-preview ${current.kind === 'fragment' ? 'is-fragment' : ''} ${inPuzzle ? 'over-puzzle' : ''}`}
          data-testid="phone-preview"
          data-message={current.id}
          onClick={() => setOpen(true)}
        >
          {current.kind === 'fragment' ? (
            <span className="avatar avatar-fragment" aria-hidden="true">
              <FragmentIcon size={18} />
            </span>
          ) : (
            <Avatar sender={current.sender} />
          )}
          <span className="preview-text">
            <strong>
              {t(
                current.kind === 'fragment'
                  ? 'fragment.title'
                  : (`sender.${current.sender}` as TextKey),
              )}
            </strong>
            <span>
              <MessageText template={t(current.textKey)} />
            </span>
          </span>
        </button>
      )}
      <button
        ref={iconRef}
        type="button"
        className="phone-icon"
        aria-label={
          unread > 0
            ? `${t('phone.open')}, ${t('phone.unread', { count: unread })}`
            : t('phone.open')
        }
        aria-expanded={open}
        data-testid="phone-icon"
        onClick={() => setOpen(!open)}
        // Its own wiggle only: the badge's pop (T-062) ends inside it too.
        onAnimationEnd={(e) =>
          e.target === e.currentTarget && e.currentTarget.classList.remove('buzz')
        }
      >
        <PhoneIcon />
        {unread > 0 && (
          // Keyed by the count, so each new message pops it in again (T-062).
          <span key={unread} className="unread-badge" data-testid="unread-badge" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
