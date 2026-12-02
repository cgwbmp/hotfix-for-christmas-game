import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SPRITES, type SpriteId } from '../game/sprites.manifest';
import { Clay, spriteUrl } from './Clay';

const SITE = 'https://owner.example';

describe('clay sprites (T-059)', () => {
  it('lists only WebP sprites by group, each with a 12-digit content hash', () => {
    for (const [id, hash] of Object.entries(SPRITES)) {
      expect(id).toMatch(/^[a-z-]+\/[a-z0-9-]+$/);
      expect(hash).toMatch(/^[0-9a-f]{12}$/);
    }
  });

  for (const base of ['/', '/hotfix-for-christmas/']) {
    it(`resolves every sprite on the site origin under the base ${base}`, () => {
      for (const id of Object.keys(SPRITES) as SpriteId[]) {
        const url = new URL(spriteUrl(id, base), `${SITE}${base}`);
        expect(url.origin).toBe(SITE);
        expect(url.pathname).toBe(`${base}assets/sprites/${id}.webp`);
        expect(url.searchParams.get('v')).toBe(SPRITES[id]);
      }
    });
  }

  it('is decorative and keeps its vector fallback until the sprite loads', () => {
    const html = renderToStaticMarkup(
      createElement(Clay, { id: 'route/house' }, createElement('svg', { 'data-fallback': '' })),
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('alt=""');
    expect(html).toContain('data-fallback');
    expect(html).toContain('draggable="false"');
  });
});
