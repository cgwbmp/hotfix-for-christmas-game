/** The self-hosted font files (T-059): read by tools/fonts.ts and tools/check-assets.ts. */

/** Under public/, so relative to the site base. */
export const FONT_DIR = 'assets/fonts';

/** The package's SIL Open Font License, copied next to the fonts. */
export const FONT_LICENCE = 'OFL.txt';

export const FONT_WEIGHTS = [400, 700, 800] as const;
export const FONT_SUBSETS = ['latin', 'cyrillic'] as const;

export const FONT_FILES = FONT_SUBSETS.flatMap((subset) =>
  FONT_WEIGHTS.map((weight) => `nunito-${subset}-${weight}-normal.woff2`),
);
