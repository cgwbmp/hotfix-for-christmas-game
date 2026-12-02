/**
 * Copies the self-hosted UI font into public/assets/fonts/ (T-059, ADR 0015). Run: pnpm fonts
 *
 * Nunito from the `@fontsource/nunito` dev dependency: only the Latin and Cyrillic woff2 subsets
 * of the weights the CSS uses (400, 700, 800; 600 resolves to the 700 face), and the package's
 * SIL OFL 1.1 licence next to them. src/app/fonts.css declares them. Same package, same bytes.
 * `pnpm check-assets` checks that the files are there.
 */
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { FONT_FILES, FONT_DIR, FONT_LICENCE } from './fontFiles.ts';

const PACKAGE = 'node_modules/@fontsource/nunito';
const OUT = join('public', FONT_DIR);

mkdirSync(OUT, { recursive: true });
const keep = new Set<string>([FONT_LICENCE]);
for (const file of FONT_FILES) {
  copyFileSync(join(PACKAGE, 'files', file), join(OUT, file));
  keep.add(file);
}
copyFileSync(join(PACKAGE, 'LICENSE'), join(OUT, FONT_LICENCE));
for (const name of readdirSync(OUT)) {
  if (keep.has(name)) continue;
  console.log(`  removed stale ${join(OUT, name)}`);
  rmSync(join(OUT, name));
}
console.log(`fonts: ${FONT_FILES.length} woff2 file(s) and ${FONT_LICENCE} in ${OUT}`);
