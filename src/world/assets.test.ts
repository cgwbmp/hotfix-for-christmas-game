import { describe, expect, it } from 'vitest';
import { ASSETS, type AssetId } from '../game/assets.manifest';
import { assetUrl, BASIS_TRANSCODER_DIR, transcoderPath } from './assetUrls';

const SITE = 'https://owner.example';

describe('asset loading stays on the site origin (T-085)', () => {
  const ids = Object.keys(ASSETS) as AssetId[];

  for (const base of ['/', '/hotfix-for-christmas/']) {
    it(`resolves the transcoder and every GLB under the base ${base}`, () => {
      const page = `${SITE}${base}`;
      const transcoder = new URL(transcoderPath(base), page);
      expect(transcoder.origin).toBe(SITE);
      expect(transcoder.pathname).toBe(`${base}${BASIS_TRANSCODER_DIR}`);
      for (const id of ids) {
        const url = new URL(assetUrl(id, base), page);
        expect(url.origin).toBe(SITE);
        expect(url.pathname).toBe(`${base}${ASSETS[id].url}`);
        expect(url.searchParams.get('v')).toBe(ASSETS[id].hash);
      }
    });
  }

  it('defaults to the Vite base', () => {
    expect(transcoderPath()).toBe(`${import.meta.env.BASE_URL}${BASIS_TRANSCODER_DIR}`);
  });
});
