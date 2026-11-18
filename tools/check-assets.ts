/**
 * Fails when a shipped asset exceeds its budget (docs/budgets.md).
 * Stub from T-006: it lists GLBs and matches them to a budget; the triangle count
 * is read by gltf-transform once the asset pipeline exists (T-052).
 * Run: pnpm check-assets
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = 'public/assets';
const budgets = JSON.parse(readFileSync('tools/asset-budgets.json', 'utf8')) as Record<
  string,
  number | string
>;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const glbs = walk(ROOT).filter((p) => p.endsWith('.glb'));
const failures: string[] = [];
for (const file of glbs) {
  const rel = relative(ROOT, file);
  const budget = Object.entries(budgets).find(
    ([prefix, value]) => typeof value === 'number' && rel.startsWith(prefix),
  );
  if (!budget) failures.push(`${rel}: no triangle budget matches this path`);
  // T-052: count triangles with gltf-transform and compare with budget[1].
}

console.log(`check-assets: ${glbs.length} GLB file(s) checked`);
if (failures.length > 0) {
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
