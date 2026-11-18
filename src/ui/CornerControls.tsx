import { useGame } from '../game/useGame';
import { LANGUAGES, type Language } from '../i18n/languages';
import { useLanguage, useT } from '../i18n/useT';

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
        aria-label={t(muted ? 'hud.unmute' : 'hud.mute')}
        data-testid="mute-button"
        onClick={() => setMuted(!muted)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
          {muted ? (
            <path
              d="M16 9l5 6M21 9l-5 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M16 8c2 2 2 6 0 8M18.5 5.5c3.5 3.5 3.5 9.5 0 13"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          )}
        </svg>
      </button>
    </div>
  );
}
