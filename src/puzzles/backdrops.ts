import { BACKDROP_FILES } from '../game/backdrops.manifest';
import type { StationId } from '../game/stationIds';
import {
  BACKDROP_WIDTHS,
  backdropFile,
  type BackdropFormat,
  type BackdropWidth,
} from './backdropFiles';

/** Site base from Vite: `/` locally, `/<repo>/` on GitHub Pages (as in src/world/assetUrls.ts). */
const BASE = import.meta.env.BASE_URL;

/**
 * The backdrops are 2752:1536 = 43:24 and cover the screen. On a screen narrower than that the
 * height sets the drawn width (100vh × 43/24 = 179.2vh); otherwise the width does. 177vh
 * under-reports by about 1 %, so a 16:9 screen at 1× takes the 1280w file rather than the 2560w
 * one; the shell's blur hides the difference.
 */
export const BACKDROP_SIZES = '(max-aspect-ratio: 43/24) 177vh, 100vw';

/** URL of an encoded backdrop; the content hash in the query busts caches when the file changes. */
export function backdropUrl(
  id: StationId,
  width: BackdropWidth,
  format: BackdropFormat,
  base: string = BASE,
): string {
  const file = backdropFile(id, width, format);
  const entry = BACKDROP_FILES[file];
  return entry ? `${base}${file}?v=${entry.hash}` : `${base}${file}`;
}

export function backdropSrcSet(id: StationId, format: BackdropFormat, base: string = BASE): string {
  return BACKDROP_WIDTHS.map((w) => `${backdropUrl(id, w, format, base)} ${w}w`).join(', ');
}
