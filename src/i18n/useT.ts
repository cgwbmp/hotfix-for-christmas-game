import { useEffect } from 'react';
import { useGame } from '../game/useGame';
import type { Language } from './languages';
import { detectLanguage, translate, type Params, type TextKey } from './translate';

/** The active language: the stored choice wins, else the browser's language. */
export function resolveLanguage(stored: Language | null): Language {
  if (stored) return stored;
  return detectLanguage(typeof navigator === 'undefined' ? undefined : navigator.languages);
}

export function useLanguage(): Language {
  return resolveLanguage(useGame((s) => s.settings.language));
}

export function useT(): (key: TextKey, params?: Params) => string {
  const language = useLanguage();
  return (key, params) => translate(language, key, params);
}

/** Keeps <html lang> and the document title in step with the active language. */
export function useDocumentLanguage(): void {
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = translate(language, 'app.title');
  }, [language]);
}
