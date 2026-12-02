import { ASSETS, type AssetId } from '../game/assets.manifest';

/**
 * Where three's KTX2 (Basis) transcoder is served, under the site base. `pnpm assets` copies it
 * from three into public/ (tools/assets/decoders.ts), so it comes from the site's own origin.
 */
export const BASIS_TRANSCODER_DIR = 'decoders/basis/';

/** Site base from Vite: `/` locally, `/<repo>/` on GitHub Pages. */
const BASE = import.meta.env.BASE_URL;

export function transcoderPath(base: string = BASE): string {
  return `${base}${BASIS_TRANSCODER_DIR}`;
}

/** URL of a shipped GLB; the content hash in the query busts caches when the file changes. */
export function assetUrl(id: AssetId, base: string = BASE): string {
  const entry = ASSETS[id];
  return `${base}${entry.url}?v=${entry.hash}`;
}
