import type { StationId } from '../game/stationIds';

/**
 * The hangar interior backdrops behind each puzzle (T-058): one image per station, encoded by
 * `pnpm backdrops` (tools/backdrops.ts) at these widths and formats. A leaf module, so the node
 * tools can import it as well as the game.
 */
export const BACKDROP_WIDTHS = [1280, 2560] as const;
export const BACKDROP_FORMATS = ['avif', 'webp'] as const;

export type BackdropWidth = (typeof BACKDROP_WIDTHS)[number];
export type BackdropFormat = (typeof BACKDROP_FORMATS)[number];

/** Under public/, so relative to the site base: `assets/backdrops/<id>-<width>.<format>`. */
export const BACKDROP_DIR = 'assets/backdrops';

export function backdropFile(id: StationId, width: BackdropWidth, format: BackdropFormat): string {
  return `${BACKDROP_DIR}/${id}-${width}.${format}`;
}
