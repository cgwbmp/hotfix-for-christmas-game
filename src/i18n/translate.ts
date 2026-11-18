import en from './en.json';
import ru from './ru.json';
import type { Language } from './languages';

type DictKey = keyof typeof en;
/** A plural group `x` exists when `x.other` does; pass a numeric `count`. */
type PluralKey = DictKey extends infer K ? (K extends `${infer B}.other` ? B : never) : never;
export type TextKey = DictKey | PluralKey;
export type Params = Record<string, string | number>;
type Dictionary = Record<string, string>;

const DICTIONARIES: Record<Language, Dictionary> = { en, ru };

/** Pick `ru` when the browser's first preferred language is Russian, else `en`. */
export function detectLanguage(languages: readonly string[] | undefined): Language {
  const first = languages?.[0]?.toLowerCase() ?? '';
  return first === 'ru' || first.startsWith('ru-') ? 'ru' : 'en';
}

export function interpolate(template: string, params: Params | undefined): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Names of `{param}` placeholders in a template. */
export function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
}

let warn: (message: string) => void = (message) => console.warn(message);
/** Tests replace the missing-key reporter. */
export function setMissingKeyReporter(fn: (message: string) => void): void {
  warn = fn;
}

/**
 * Translate a key. With a numeric `count` param and plural variants present
 * (`key.one`, `key.few`, `key.many`, `key.other`), picks the form via Intl.PluralRules.
 */
export function translate(language: Language, key: TextKey, params?: Params): string {
  const dict = DICTIONARIES[language];
  let template = dict[key];
  if (params && typeof params.count === 'number') {
    const form = new Intl.PluralRules(language).select(params.count);
    template = dict[`${key}.${form}`] ?? dict[`${key}.other`] ?? template;
  }
  if (template === undefined) {
    warn(`[i18n] missing key "${key}" for ${language}`);
    return key;
  }
  return interpolate(template, params);
}

export function dictionary(language: Language): Readonly<Dictionary> {
  return DICTIONARIES[language];
}
