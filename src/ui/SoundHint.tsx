import { useStore } from 'zustand';
import { audioStatus } from '../audio/audio';
import { useGame } from '../game/useGame';
import { useT } from '../i18n/useT';
import { SpeakerIcon } from './icons';

/** Before the browser lets sound start: a small, non-blocking "tap for sound" pulse by the mute button (T-019). */
export function SoundHint() {
  const t = useT();
  const unlocked = useStore(audioStatus, (s) => s.unlocked);
  const muted = useGame((s) => s.settings.muted);
  if (unlocked || muted) return null;
  return (
    <div className="sound-hint" data-testid="sound-hint" aria-hidden="true">
      <SpeakerIcon size={18} />
      <span>{t('hud.tapForSound')}</span>
    </div>
  );
}
