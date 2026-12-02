/**
 * Encodes the hangar interior backdrops behind the puzzles (T-058). Run: pnpm backdrops
 *
 * Reads the owner's images, `references/<station-id>.jpeg`, and writes AVIF and WebP at each width
 * in src/puzzles/backdropFiles.ts (keeping the aspect, never upscaling) to public/assets/backdrops/,
 * plus src/game/backdrops.manifest.ts. Fails when a source no longer matches the sha256 in
 * docs/art/t058/backdrops.provenance.json, or when an AVIF at 1280w is over its budget
 * (tools/asset-budgets.json, docs/budgets.md). Same sources give the same bytes.
 * CI does not run this; `pnpm check-assets` checks the committed output.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import sharp from 'sharp';
import { STATION_IDS } from '../src/game/stationIds.ts';
import {
  BACKDROP_DIR,
  BACKDROP_FORMATS,
  BACKDROP_WIDTHS,
  backdropFile,
  type BackdropFormat,
} from '../src/puzzles/backdropFiles.ts';
import { contentHash } from './assets/manifest.ts';
import { renderBackdropManifest, type BackdropEntry } from './backdropManifest.ts';

const SOURCE_DIR = 'references';
const PROVENANCE = 'docs/art/t058/backdrops.provenance.json';
const MANIFEST = 'src/game/backdrops.manifest.ts';
const OUT_DIR = join('public', BACKDROP_DIR);

/**
 * Picked so all nine stay far under budget (largest AVIF 1280w about 47 KB) with no visible
 * banding under the shell's blur. Effort is fixed: the encoders are deterministic at a given
 * effort, so a rerun gives identical bytes.
 */
const QUALITY = {
  avif: { quality: 60, effort: 6 },
  webp: { quality: 78, effort: 6 },
} as const satisfies Record<BackdropFormat, { quality: number; effort: number }>;

interface Budgets {
  backdropAvif1280KB: number;
}
interface Provenance {
  images: { station: string; source: string; sha256: string }[];
}

async function encode(source: Buffer, width: number, fmt: BackdropFormat): Promise<Buffer> {
  const image = sharp(source).resize({ width, withoutEnlargement: true });
  return fmt === 'avif' ? image.avif(QUALITY.avif).toBuffer() : image.webp(QUALITY.webp).toBuffer();
}

async function main() {
  const budgets = JSON.parse(readFileSync('tools/asset-budgets.json', 'utf8')) as Budgets;
  const provenance = JSON.parse(readFileSync(PROVENANCE, 'utf8')) as Provenance;
  const failures: string[] = [];
  const entries: BackdropEntry[] = [];
  const outputs = new Set<string>();
  mkdirSync(OUT_DIR, { recursive: true });

  for (const id of STATION_IDS) {
    const path = join(SOURCE_DIR, `${id}.jpeg`);
    if (!existsSync(path)) {
      failures.push(`${id}: source ${path} is missing`);
      continue;
    }
    const source = readFileSync(path);
    const sha256 = createHash('sha256').update(source).digest('hex');
    const recorded = provenance.images.find((p) => p.station === id);
    if (!recorded || recorded.source !== path || recorded.sha256 !== sha256) {
      failures.push(`${id}: ${path} does not match ${PROVENANCE} (update the provenance first)`);
      continue;
    }
    const row: string[] = [];
    for (const width of BACKDROP_WIDTHS) {
      for (const fmt of BACKDROP_FORMATS) {
        const bytes = await encode(source, width, fmt);
        const meta = await sharp(bytes).metadata();
        const url = backdropFile(id, width, fmt);
        // The srcset descriptor says `<width>w`, so the file must be exactly that wide.
        if (meta.width !== width) failures.push(`${url}: ${meta.width} px wide, expected ${width}`);
        if (
          fmt === 'avif' &&
          width === 1280 &&
          bytes.byteLength > budgets.backdropAvif1280KB * 1024
        ) {
          failures.push(
            `${url}: ${(bytes.byteLength / 1024).toFixed(1)} KB, budget ${budgets.backdropAvif1280KB} KB`,
          );
        }
        const out = join('public', url);
        writeFileSync(out, bytes);
        outputs.add(out);
        entries.push({
          url,
          bytes: bytes.byteLength,
          hash: contentHash(bytes),
          width: meta.width,
          height: meta.height,
        });
        row.push(`${fmt} ${width}w ${(bytes.byteLength / 1024).toFixed(1)} KB`);
      }
    }
    console.log(`  ${id.padEnd(12)} ${row.join(', ')}`);
  }

  for (const name of readdirSync(OUT_DIR)) {
    const stale = join(OUT_DIR, name);
    if (outputs.has(stale)) continue;
    console.log(`  removed stale ${stale}`);
    rmSync(stale);
  }

  if (failures.length > 0) {
    for (const f of failures) console.error(`  ✗ ${f}`);
    console.error(`backdrops: not writing ${MANIFEST}`);
    process.exit(1);
  }
  const text = renderBackdropManifest(entries);
  writeFileSync(
    MANIFEST,
    await format(text, { ...(await resolveConfig(MANIFEST)), filepath: MANIFEST }),
  );
  const total = entries.reduce((s, e) => s + e.bytes, 0);
  console.log(
    `backdrops: ${entries.length} file(s), ${(total / 1024).toFixed(1)} KB; ` +
      `AVIF q${QUALITY.avif.quality} effort ${QUALITY.avif.effort}, WebP q${QUALITY.webp.quality} effort ${QUALITY.webp.effort}; wrote ${MANIFEST}`,
  );
}

await main();
