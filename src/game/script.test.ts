import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import ru from '../i18n/ru.json';
import { ALL_MESSAGES, SCRIPT } from './script';

const dicts = { en: en as Record<string, string>, ru: ru as Record<string, string> };

/** Sentences end with . ! ? or … followed by space or end; emoji-only lines count as one. */
function sentenceCount(text: string): number {
  const stripped = text.replace(/\{\w+\}/g, 'X').replace(/\b\w+\.\w+\b/g, 'file');
  const parts = stripped.split(/[.!?…]+(?=\s|$|["»”])/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  return Math.max(1, parts.length);
}

describe('script', () => {
  it('has unique message ids', () => {
    const ids = ALL_MESSAGES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every message text exists in both languages', () => {
    for (const m of ALL_MESSAGES) {
      expect(dicts.en[m.textKey], m.textKey).toBeTypeOf('string');
      expect(dicts.ru[m.textKey], m.textKey).toBeTypeOf('string');
    }
  });

  it('every message is 1–3 sentences in both languages', () => {
    for (const m of ALL_MESSAGES)
      for (const [lang, d] of Object.entries(dicts)) {
        const n = sentenceCount(d[m.textKey] ?? '');
        expect(n, `${lang} ${m.textKey}: ${d[m.textKey]}`).toBeLessThanOrEqual(3);
      }
  });

  it('never leaks the lead reindeer name before the reveal, and never hints at an old one', () => {
    const afterReveal = SCRIPT.filter(
      (b) =>
        b.trigger.type === 'finale' ||
        b.trigger.type === 'fixApproved' ||
        ('station' in b.trigger &&
          b.trigger.station === 'navigation' &&
          b.trigger.type === 'solved'),
    ).flatMap((b) => b.messages.map((m) => m.textKey));
    for (const [key, text] of [...Object.entries(dicts.en), ...Object.entries(dicts.ru)]) {
      expect(text, key).not.toMatch(/rudolph|рудольф|red nose|красн\S* нос|R█/i);
      if (key.startsWith('reindeer.') || afterReveal.includes(key as never)) continue;
      expect(text, key).not.toMatch(/\bNova\b|Нов[аыеу]\b/);
    }
  });

  it('sentence counter counts sentences', () => {
    expect(sentenceCount('One. Two! Three?')).toBe(3);
    expect(sentenceCount('deploy.log — Dec 22: done. Reviewers: none.')).toBe(2);
    expect(sentenceCount('🤗')).toBe(1);
  });
});
