import { useGame } from '../game/useGame';
import { LANGUAGES, type Language } from '../i18n/languages';
import { useLanguage, useT } from '../i18n/useT';
import { SpeakerIcon } from './icons';

/** Top-right corner, always visible: language select and the mute button (spec: mute always available). */
export function CornerControls() {
  const t = useT();
  const language = useLanguage();
  const setLanguage = useGame((s) => s.setLanguage);
  const muted = useGame((s) => s.settings.muted);
  const setMuted = useGame((s) => s.setMuted);
  return (
    <div className="corner-controls">
      <select
        className="lang-select"
        aria-label={t('hud.language')}
        data-testid="lang-select"
        value={language}
        onChange={(e) => setLanguage(e.target.value as Language)}
      >
        {LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {t(l === 'en' ? 'lang.enName' : 'lang.ruName')}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="hud-button mute-button"
        aria-pressed={muted}
        // One name; the pressed state says whether it is on (T-080: a toggle's name must not flip).
        aria-label={t('hud.mute')}
        data-testid="mute-button"
        onClick={() => setMuted(!muted)}
      >
        <SpeakerIcon muted={muted} />
      </button>
    </div>
  );
}
