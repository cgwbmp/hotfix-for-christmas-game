/**
 * Fails when dev-only code leaks into a production bundle (T-007, T-034).
 * Run after `pnpm build` (not the e2e build): pnpm check-bundle
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const FORBIDDEN = ['__HOTFIX_DEBUG_PANEL__', '__game', '__HOTFIX_PLAYTEST__'];

const files = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.js'));
const leaks: string[] = [];
for (const file of files) {
  const text = readFileSync(join(DIST, 'assets', file), 'utf8');
  for (const marker of FORBIDDEN) if (text.includes(marker)) leaks.push(`${file}: ${marker}`);
}
console.log(`check-bundle: ${files.length} JS file(s) scanned`);
if (leaks.length > 0) {
  for (const l of leaks) console.error(`  ✗ dev-only code in production bundle: ${l}`);
  process.exit(1);
}
