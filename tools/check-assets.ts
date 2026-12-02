/**
 * Fails when a shipped asset exceeds its budget (docs/budgets.md, tools/asset-budgets.json):
 * triangles per GLB by path prefix, texture size and format, the 3D download (GLBs plus the
 * self-hosted decoders) against the time-to-playable payload, and an estimate of GPU texture
 * memory. Also checks that src/game/assets.manifest.ts matches the files (rerun `pnpm assets`).
 * Puzzle backdrops (T-058): every station has each width and format, exactly that wide, the AVIF
 * at 1280w within its budget, and src/game/backdrops.manifest.ts matches (rerun `pnpm backdrops`).
 * Clay sprites (T-059): every file in src/game/sprites.manifest.ts exists as a WebP with alpha, its
 * hash matches, no file is unlisted, and the total is within `spritesKB` (rerun `pnpm sprites`); the
 * app icons are PNGs of their size; the self-hosted fonts and their licence are there (`pnpm fonts`).
 * Reads only committed output, so CI can run it without the raw Meshy files (ADR 0008).
 * Run: pnpm check-assets
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import sharp from 'sharp';
import { createIO } from './assets/io.ts';
import { countTriangles, listTextures } from './assets/inspect.ts';
import { contentHash } from './assets/manifest.ts';
import { ASSETS } from '../src/game/assets.manifest.ts';
import { BACKDROP_FILES } from '../src/game/backdrops.manifest.ts';
import { SPRITES } from '../src/game/sprites.manifest.ts';
import { FONT_DIR, FONT_FILES, FONT_LICENCE } from './fontFiles.ts';
import { STATION_IDS } from '../src/game/stationIds.ts';
import {
  BACKDROP_DIR,
  BACKDROP_FORMATS,
  BACKDROP_WIDTHS,
  backdropFile,
} from '../src/puzzles/backdropFiles.ts';

const ROOT = 'public/assets';
const DECODERS = 'public/decoders';
const MB = 1024 * 1024;

interface Budgets {
  triangles: Record<string, number>;
  maxTextureSize: number;
  payloadMB: number;
  gpuTextureMB: number;
  backdropAvif1280KB: number;
  spritesKB: number;
  fontsKB: number;
}
const budgets = JSON.parse(readFileSync('tools/asset-budgets.json', 'utf8')) as Budgets;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const io = await createIO();
const glbs = walk(ROOT)
  .filter((p) => p.endsWith('.glb'))
  .sort();
const failures: string[] = [];
let glbBytes = 0;
let gpuBytes = 0;
const manifestByUrl = new Map<
  string,
  { id: string; bytes: number; hash: string; triangles: number }
>(Object.entries(ASSETS).map(([id, e]) => [e.url, { id, ...e }]));

for (const file of glbs) {
  const rel = relative(ROOT, file);
  const bytes = readFileSync(file);
  glbBytes += bytes.byteLength;
  const doc = await io.read(file);
  const triangles = countTriangles(doc);
  const textures = listTextures(doc);

  const budget = Object.entries(budgets.triangles).find(([prefix]) => rel.startsWith(prefix));
  if (!budget) failures.push(`${rel}: no triangle budget matches this path`);
  else if (triangles > budget[1]) {
    failures.push(`${rel}: ${triangles} triangles, budget ${budget[1]} (${budget[0]})`);
  }
  for (const t of textures) {
    if (t.mimeType !== 'image/ktx2') failures.push(`${rel}: texture is ${t.mimeType}, not KTX2`);
    if (Math.max(t.width, t.height) > budgets.maxTextureSize) {
      failures.push(`${rel}: texture ${t.width}×${t.height}, max ${budgets.maxTextureSize}`);
    }
    // Estimate: 1 byte per texel (BC7/ASTC 4×4, the largest compressed targets) plus a third for mips.
    gpuBytes += (t.width * t.height * 4) / 3;
  }

  const entry = manifestByUrl.get(`assets/${rel}`);
  if (!entry) failures.push(`${rel}: not in src/game/assets.manifest.ts (run pnpm assets)`);
  else {
    manifestByUrl.delete(`assets/${rel}`);
    const hash = contentHash(bytes);
    if (entry.bytes !== bytes.byteLength || entry.hash !== hash || entry.triangles !== triangles) {
      failures.push(`${rel}: manifest entry "${entry.id}" is stale (run pnpm assets)`);
    }
  }
  const size = textures.map((t) => `${t.width}×${t.height}`).join(', ') || 'no textures';
  console.log(
    `  ${rel.padEnd(30)} ${(bytes.byteLength / 1024).toFixed(1).padStart(7)} KB  ${String(triangles).padStart(6)} tris  ${size}`,
  );
}
for (const [url, e] of manifestByUrl) failures.push(`${url}: manifest entry "${e.id}" has no file`);

// Puzzle backdrops: loaded when a puzzle opens, so not part of the time-to-playable payload.
const backdropManifest = new Map(Object.entries(BACKDROP_FILES));
let backdropBytes = 0;
for (const id of STATION_IDS) {
  const row: string[] = [];
  for (const width of BACKDROP_WIDTHS) {
    for (const fmt of BACKDROP_FORMATS) {
      const url = backdropFile(id, width, fmt);
      const entry = backdropManifest.get(url);
      backdropManifest.delete(url);
      let bytes: Buffer;
      try {
        bytes = readFileSync(join('public', url));
      } catch {
        failures.push(`${url}: missing (run pnpm backdrops)`);
        continue;
      }
      backdropBytes += bytes.byteLength;
      const meta = await sharp(bytes).metadata();
      if (meta.format !== (fmt === 'avif' ? 'heif' : 'webp') || meta.width !== width) {
        failures.push(`${url}: ${meta.format} ${meta.width} px wide, expected ${fmt} ${width}`);
      }
      if (
        fmt === 'avif' &&
        width === 1280 &&
        bytes.byteLength > budgets.backdropAvif1280KB * 1024
      ) {
        failures.push(
          `${url}: ${(bytes.byteLength / 1024).toFixed(1)} KB, budget ${budgets.backdropAvif1280KB} KB`,
        );
      }
      if (!entry)
        failures.push(`${url}: not in src/game/backdrops.manifest.ts (run pnpm backdrops)`);
      else if (
        entry.bytes !== bytes.byteLength ||
        entry.hash !== contentHash(bytes) ||
        entry.width !== meta.width ||
        entry.height !== meta.height
      ) {
        failures.push(`${url}: manifest entry is stale (run pnpm backdrops)`);
      }
      row.push(`${fmt} ${width}w ${(bytes.byteLength / 1024).toFixed(1)} KB`);
    }
  }
  console.log(`  ${`${BACKDROP_DIR}/${id}`.padEnd(30)} ${row.join(', ')}`);
}
for (const url of backdropManifest.keys()) failures.push(`${url}: manifest entry has no file`);
for (const name of readdirSync(join('public', BACKDROP_DIR))) {
  const url = `${BACKDROP_DIR}/${name}`;
  if (!(url in BACKDROP_FILES)) failures.push(`${url}: not in src/game/backdrops.manifest.ts`);
}

// Clay sprites: loaded when a puzzle or the phone shows them, so outside the time-to-playable payload.
const SPRITE_DIR = 'public/assets/sprites';
let spriteBytes = 0;
const spriteFiles = new Set(walk(SPRITE_DIR).map((p) => relative(SPRITE_DIR, p)));
for (const [id, hash] of Object.entries(SPRITES)) {
  const file = `${id}.webp`;
  spriteFiles.delete(file);
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(SPRITE_DIR, file));
  } catch {
    failures.push(`sprites/${file}: missing (run pnpm sprites)`);
    continue;
  }
  spriteBytes += bytes.byteLength;
  const meta = await sharp(bytes).metadata();
  if (meta.format !== 'webp' || !meta.hasAlpha)
    failures.push(`sprites/${file}: not a WebP with alpha`);
  if (contentHash(bytes) !== hash)
    failures.push(`sprites/${file}: manifest hash is stale (run pnpm sprites)`);
}
for (const file of spriteFiles)
  failures.push(`sprites/${file}: not in src/game/sprites.manifest.ts`);
if (spriteBytes > budgets.spritesKB * 1024) {
  failures.push(`sprites ${(spriteBytes / 1024).toFixed(1)} KB, budget ${budgets.spritesKB} KB`);
}

// App icons (PNG, from `pnpm sprites`) and the link-preview image (`pnpm og`).
const ICONS: Record<string, number> = {
  'icons/icon-512.png': 512,
  'icons/icon-192.png': 192,
  'icons/apple-touch-icon.png': 180,
  'icons/favicon-32.png': 32,
};
let iconBytes = 0;
for (const [file, size] of Object.entries(ICONS)) {
  try {
    const bytes = readFileSync(join('public', file));
    iconBytes += bytes.byteLength;
    const meta = await sharp(bytes).metadata();
    if (meta.format !== 'png' || meta.width !== size || meta.height !== size) {
      failures.push(
        `${file}: ${meta.format} ${meta.width}×${meta.height}, expected png ${size}×${size}`,
      );
    }
  } catch {
    failures.push(`${file}: missing (run pnpm sprites)`);
  }
}
for (const file of ['favicon.svg', 'manifest.webmanifest', 'og-image.jpg']) {
  try {
    iconBytes += statSync(join('public', file)).size;
  } catch {
    failures.push(`${file}: missing`);
  }
}

// Self-hosted fonts and their licence.
let fontBytes = 0;
for (const file of [...FONT_FILES, FONT_LICENCE]) {
  try {
    const size = statSync(join('public', FONT_DIR, file)).size;
    if (file !== FONT_LICENCE) fontBytes += size;
  } catch {
    failures.push(`${FONT_DIR}/${file}: missing (run pnpm fonts)`);
  }
}
if (fontBytes > budgets.fontsKB * 1024) {
  failures.push(`fonts ${(fontBytes / 1024).toFixed(1)} KB, budget ${budgets.fontsKB} KB`);
}

const decoderBytes = walk(DECODERS).reduce((s, p) => s + statSync(p).size, 0);
const payload = glbBytes + decoderBytes;
if (payload > budgets.payloadMB * MB) {
  failures.push(`3D payload ${(payload / MB).toFixed(2)} MB, budget ${budgets.payloadMB} MB`);
}
if (gpuBytes > budgets.gpuTextureMB * MB) {
  failures.push(
    `GPU textures ~${(gpuBytes / MB).toFixed(1)} MB, budget ${budgets.gpuTextureMB} MB`,
  );
}

console.log(
  `check-assets: ${glbs.length} GLB file(s); 3D payload ${(payload / MB).toFixed(2)} MB ` +
    `(GLBs ${(glbBytes / MB).toFixed(2)} + decoders ${(decoderBytes / MB).toFixed(2)}, budget ${budgets.payloadMB} MB); ` +
    `GPU textures ~${(gpuBytes / MB).toFixed(1)} MB (budget ${budgets.gpuTextureMB} MB); ` +
    `backdrops ${(backdropBytes / MB).toFixed(2)} MB (AVIF 1280w ≤ ${budgets.backdropAvif1280KB} KB each); ` +
    `sprites ${Object.keys(SPRITES).length} ${(spriteBytes / 1024).toFixed(1)} KB (budget ${budgets.spritesKB} KB); ` +
    `fonts ${FONT_FILES.length} ${(fontBytes / 1024).toFixed(1)} KB (budget ${budgets.fontsKB} KB); ` +
    `icons and link preview ${(iconBytes / 1024).toFixed(1)} KB`,
);
if (failures.length > 0) {
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
