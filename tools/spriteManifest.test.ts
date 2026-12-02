import { describe, expect, it } from 'vitest';
import { renderSpriteManifest, SPRITE_MANIFEST_HEADER } from './spriteManifest';

describe('sprite manifest (T-059)', () => {
  const entries = [
    { id: 'route/house', hash: 'bbbbbbbbbbbb' },
    { id: 'engine/tile', hash: 'aaaaaaaaaaaa' },
  ];

  it('is marked generated, sorted by id and independent of input order', () => {
    const text = renderSpriteManifest(entries);
    expect(text.startsWith(SPRITE_MANIFEST_HEADER)).toBe(true);
    expect(text.indexOf('engine/tile')).toBeLessThan(text.indexOf('route/house'));
    expect(renderSpriteManifest([...entries].reverse())).toBe(text);
    expect(text).toContain('"route/house": "bbbbbbbbbbbb",');
  });
});
