import { useStore } from 'zustand';
import { audioStatus } from '../audio/audio';
import { useGame } from '../game/useGame';
import { useT } from '../i18n/useT';

/** Before the browser lets sound start: a small, non-blocking "tap for sound" pulse by the mute button (T-019). */
export function SoundHint() {
  const t = useT();
  const unlocked = useStore(audioStatus, (s) => s.unlocked);
  const muted = useGame((s) => s.settings.muted);
  if (unlocked || muted) return null;
  return (
    <div className="sound-hint" data-testid="sound-hint" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        <path
          d="M16 8c2 2 2 6 0 8"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      <span>{t('hud.tapForSound')}</span>
    </div>
  );
}
