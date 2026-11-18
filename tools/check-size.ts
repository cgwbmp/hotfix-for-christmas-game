/**
 * Fails when the shipped JS exceeds the gzip budget in docs/budgets.md (T-002, T-006).
 * Run after `pnpm build`: pnpm check-size
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 400;
const DIST = process.argv[2] ?? 'dist';

const files = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.js'));
let total = 0;
for (const file of files) {
  const size = gzipSync(readFileSync(join(DIST, 'assets', file)), { level: 9 }).length;
  total += size;
  console.log(`  ${(size / 1024).toFixed(1).padStart(7)} KB  ${file}`);
}
const kb = total / 1024;
console.log(`check-size: JS ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);
if (kb > BUDGET_KB) {
  console.error(`  ✗ over budget by ${(kb - BUDGET_KB).toFixed(1)} KB`);
  process.exit(1);
}
