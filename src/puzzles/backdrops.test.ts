import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BACKDROP_FILES } from '../game/backdrops.manifest';
import { STATION_IDS } from '../game/stationIds';
import { Backdrop } from './Backdrop';
import { BACKDROP_FORMATS, BACKDROP_WIDTHS, backdropFile } from './backdropFiles';
import { BACKDROP_SIZES, backdropSrcSet, backdropUrl } from './backdrops';

const SITE = 'https://owner.example';

describe('puzzle backdrops (T-058)', () => {
  it('has every width and format for every station, and nothing else', () => {
    const expected = STATION_IDS.flatMap((id) =>
      BACKDROP_WIDTHS.flatMap((w) => BACKDROP_FORMATS.map((f) => backdropFile(id, w, f))),
    );
    expect(Object.keys(BACKDROP_FILES).sort()).toEqual([...expected].sort());
    for (const url of expected) {
      const entry = BACKDROP_FILES[url]!;
      const width = Number(/-(\d+)\.\w+$/.exec(url)![1]);
      expect(entry.width).toBe(width);
      // The sources are 2752×1536; the aspect is kept.
      expect(entry.height).toBe(Math.round((width * 1536) / 2752));
    }
  });

  it('keeps every AVIF at 1280w within the 300 KB budget', () => {
    for (const id of STATION_IDS) {
      expect(BACKDROP_FILES[backdropFile(id, 1280, 'avif')]!.bytes).toBeLessThanOrEqual(300 * 1024);
    }
  });

  for (const base of ['/', '/hotfix-for-christmas/']) {
    it(`resolves every backdrop on the site origin under the base ${base}`, () => {
      const page = `${SITE}${base}`;
      for (const id of STATION_IDS) {
        for (const w of BACKDROP_WIDTHS) {
          for (const f of BACKDROP_FORMATS) {
            const file = backdropFile(id, w, f);
            const url = new URL(backdropUrl(id, w, f, base), page);
            expect(url.origin).toBe(SITE);
            expect(url.pathname).toBe(`${base}assets/backdrops/${id}-${w}.${f}`);
            expect(url.searchParams.get('v')).toBe(BACKDROP_FILES[file]!.hash);
          }
        }
      }
    });
  }

  it('lists both widths with their descriptors in a srcset', () => {
    const set = backdropSrcSet('route', 'avif', '/sub/');
    expect(set).toBe(
      `${backdropUrl('route', 1280, 'avif', '/sub/')} 1280w, ${backdropUrl('route', 2560, 'avif', '/sub/')} 2560w`,
    );
  });

  it('defaults to the Vite base', () => {
    expect(backdropUrl('engine', 1280, 'webp')).toBe(
      backdropUrl('engine', 1280, 'webp', import.meta.env.BASE_URL),
    );
  });

  it('renders a decorative picture: AVIF, then WebP, then a WebP img', () => {
    const html = renderToStaticMarkup(createElement(Backdrop, { id: 'navigation' }));
    expect(html).toMatch(/^<picture [^>]*aria-hidden="true"/);
    const avif = html.indexOf('type="image/avif"');
    const webp = html.indexOf('type="image/webp"');
    expect(avif).toBeGreaterThan(0);
    expect(webp).toBeGreaterThan(avif);
    expect(html.split(`sizes="${BACKDROP_SIZES}"`)).toHaveLength(3);
    expect(html).toContain('alt=""');
    expect(html).not.toContain('data-ready');
  });
});
