import { describe, expect, it } from 'vitest';
import en from './en.json';
import ru from './ru.json';
import {
  detectLanguage,
  interpolate,
  placeholders,
  translate,
  setMissingKeyReporter,
} from './translate';

type Dict = Record<string, string>;

/** Differences between two dictionaries: missing keys either way and mismatched placeholders. */
function compareDictionaries(a: Dict, b: Dict): string[] {
  const problems: string[] = [];
  for (const key of Object.keys(a)) if (!(key in b)) problems.push(`missing in second: ${key}`);
  for (const key of Object.keys(b)) if (!(key in a)) problems.push(`missing in first: ${key}`);
  for (const key of Object.keys(a)) {
    const av = a[key];
    const bv = b[key];
    if (av === undefined || bv === undefined) continue;
    if (av.trim() === '') problems.push(`empty in first: ${key}`);
    if (bv.trim() === '') problems.push(`empty in second: ${key}`);
    if (placeholders(av).join() !== placeholders(bv).join()) problems.push(`params differ: ${key}`);
  }
  return problems;
}

describe('i18n dictionaries', () => {
  it('en and ru have the same keys, no empty values, matching params', () => {
    expect(compareDictionaries(en, ru)).toEqual([]);
  });

  it('the parity check fails when a key is removed from one file', () => {
    const broken: Dict = { ...ru };
    delete broken['app.title'];
    expect(compareDictionaries(en, broken)).toContain('missing in second: app.title');
  });

  it('the parity check catches param mismatches and empty values', () => {
    expect(compareDictionaries({ a: 'Hi {name}' }, { a: 'Привет {nme}' })).toContain(
      'params differ: a',
    );
    expect(compareDictionaries({ a: 'x' }, { a: ' ' })).toContain('empty in second: a');
  });
});

describe('translate', () => {
  it('interpolates params', () => {
    expect(interpolate('Hi {name}, {n}!', { name: 'Mary', n: 3 })).toBe('Hi Mary, 3!');
    expect(interpolate('Hi {name}', {})).toBe('Hi {name}');
  });

  it('picks the language from navigator.languages', () => {
    expect(detectLanguage(['ru-RU', 'en'])).toBe('ru');
    expect(detectLanguage(['ru'])).toBe('ru');
    expect(detectLanguage(['en-GB', 'ru'])).toBe('en');
    expect(detectLanguage(['rue'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(undefined)).toBe('en');
  });

  it('returns the text in the requested language', () => {
    expect(translate('en', 'app.title')).toBe('Hotfix for Christmas');
    expect(translate('ru', 'app.title')).toBe('Хотфикс для Рождества');
  });

  it('reports a missing key and returns the key', () => {
    const seen: string[] = [];
    setMissingKeyReporter((m) => seen.push(m));
    expect(translate('en', 'nope' as never)).toBe('nope');
    expect(seen).toHaveLength(1);
  });

  it('uses Russian plural rules', () => {
    const rules = new Intl.PluralRules('ru');
    expect([1, 2, 5, 21].map((n) => rules.select(n))).toEqual(['one', 'few', 'many', 'one']);
  });
});
