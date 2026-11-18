import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { chat } from '../game/chatInstance';
import { getMessage, type ScriptMessage } from '../game/script';
import { useGame } from '../game/useGame';
import type { TextKey } from '../i18n/translate';
import { useT } from '../i18n/useT';
import { AVATAR, SENDER_COLOR } from './avatars';
import { MessageText } from './MessageText';
import { previews } from './previewsInstance';
import './phone.css';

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
            <span aria-hidden="true">📄</span> {t('fragment.title')}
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
      <span className="avatar" aria-hidden="true" style={{ background: SENDER_COLOR[m.sender] }}>
        {AVATAR[m.sender]}
      </span>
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
      <span className="avatar" aria-hidden="true" style={{ background: SENDER_COLOR[typing] }}>
        {AVATAR[typing]}
      </span>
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
      className="phone-thread"
      role="dialog"
      aria-label={t('phone.chatName')}
      data-testid="phone-thread"
    >
      <header className="phone-header">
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
      <ol className="phone-messages" ref={list} aria-live="polite">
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
  const setOpen = useGame((s) => s.setPhoneOpen);
  const delivered = useGame((s) => s.chat.delivered.length);
  const current = useStore(previews, (s) => s.current);
  const buzz = useStore(previews, (s) => s.buzz);
  const readCount = useStore(previews, (s) => s.readCount);
  const unread = open ? 0 : Math.max(0, delivered - readCount);
  const iconRef = useRef<HTMLButtonElement>(null);
  const inPuzzle = useGame((s) => s.session.overlay !== null);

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
    <div className="phone" data-testid="phone">
      {open && <Thread onClose={close} />}
      {!open && current && (
        <button
          type="button"
          className={`phone-preview ${current.kind === 'fragment' ? 'is-fragment' : ''} ${inPuzzle ? 'over-puzzle' : ''}`}
          data-testid="phone-preview"
          data-message={current.id}
          onClick={() => setOpen(true)}
        >
          <span
            className="avatar"
            aria-hidden="true"
            style={{ background: SENDER_COLOR[current.sender] }}
          >
            {current.kind === 'fragment' ? '📄' : AVATAR[current.sender]}
          </span>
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
        onAnimationEnd={(e) => e.currentTarget.classList.remove('buzz')}
      >
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <rect x="8" y="3" width="16" height="26" rx="3" fill="#1d1d1f" />
          <rect x="10" y="6" width="12" height="18" rx="1" fill="#9fe3ff" />
          <circle cx="16" cy="26.5" r="1.2" fill="#f1e3c4" />
          <path
            d="M12 10h8M12 13h6M12 16h7"
            stroke="#2b3a4a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        {unread > 0 && (
          <span className="unread-badge" data-testid="unread-badge" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
