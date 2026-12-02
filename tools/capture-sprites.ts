/**
 * Renders the clay puzzle sprites, phone avatars and app icons (T-059). Run: pnpm sprites
 *
 * Starts a Vite dev server on port 5931, opens its dev-only `?capture=sprites` page
 * (src/debug/capture/) in headless Chromium, and has it render every sprite with the world's clay
 * look on a transparent background, three times larger than shipped. Each sprite is then
 * downscaled and encoded here with sharp:
 * - puzzle and phone sprites as WebP with alpha in public/assets/sprites/<group>/<name>.webp, plus
 *   src/game/sprites.manifest.ts (content hashes for cache busting);
 * - app icons as PNG in public/icons/ (browsers and crawlers need PNG there).
 * Software GL (SwiftShader), a fixed size and fixed encoder settings give the same bytes on a
 * rerun. CI does not run this; `pnpm check-assets` checks the committed output.
 * Playwright is used here only as a headless browser (owner, 2026-11-20: capture tools only).
 */
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { chromium } from '@playwright/test';
import { format, resolveConfig } from 'prettier';
import sharp from 'sharp';
import { createServer } from 'vite';
import { contentHash } from './assets/manifest.ts';
import { renderSpriteManifest, type SpriteEntry } from './spriteManifest.ts';

const PORT = 5931;
/** `pnpm sprites --only <prefix>` re-renders matching sprites only (for tuning; no manifest). */
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt >= 0 ? process.argv[onlyAt + 1] : undefined;
const SPRITE_DIR = 'public/assets/sprites';
const ICON_DIR = 'public/icons';
const MANIFEST = 'src/game/sprites.manifest.ts';

/** WebP with a lossless-quality alpha edge; colour at q90 keeps the clay gradients clean. */
const WEBP = { quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true } as const;
const PNG = { compressionLevel: 9, adaptiveFiltering: true } as const;

interface Listed {
  id: string;
  width: number;
  height: number;
  format: 'webp' | 'png';
  supersample: number;
  /** Set on art another tool renders (the link preview's emblem): skipped here. */
  tool?: string;
}

/** What src/debug/capture/page.ts puts on the page's window. */
interface CaptureWindow {
  __capture?: { ready: boolean; list(): Listed[]; render(id: string): Promise<string> };
}

function walk(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
  } catch {
    return [];
  }
}

async function main() {
  const server = await createServer({
    server: { port: PORT, strictPort: true, host: '127.0.0.1' },
    logLevel: 'error',
  });
  await server.listen();
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'],
  });
  const failures: string[] = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (e) => failures.push(`page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') failures.push(`console: ${m.text()}`);
    });
    await page.goto(`http://127.0.0.1:${PORT}/?capture=sprites`);
    await page.waitForFunction(
      () => (window as unknown as CaptureWindow).__capture?.ready === true,
      null,
      { timeout: 120_000 },
    );
    const list = await page.evaluate(() => (window as unknown as CaptureWindow).__capture!.list());

    const entries: SpriteEntry[] = [];
    const outputs = new Set<string>();
    let spriteBytes = 0;
    let iconBytes = 0;
    for (const s of list.filter((x) => !x.tool && (!ONLY || x.id.startsWith(ONLY)))) {
      const b64 = await page.evaluate(
        (id) => (window as unknown as CaptureWindow).__capture!.render(id),
        s.id,
      );
      const raw = Buffer.from(b64, 'base64');
      const w = s.width * s.supersample;
      const h = s.height * s.supersample;
      if (raw.byteLength !== w * h * 4) {
        failures.push(`${s.id}: got ${raw.byteLength} bytes, expected ${w * h * 4}`);
        continue;
      }
      const img = sharp(raw, { raw: { width: w, height: h, channels: 4 } }).resize(
        s.width,
        s.height,
        { kernel: 'lanczos3' },
      );
      const bytes =
        s.format === 'png' ? await img.png(PNG).toBuffer() : await img.webp(WEBP).toBuffer();
      const out =
        s.format === 'png'
          ? join(ICON_DIR, `${s.id.split('/').pop()}.png`)
          : join(SPRITE_DIR, `${s.id}.webp`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, bytes);
      outputs.add(out);
      if (s.format === 'png') iconBytes += bytes.byteLength;
      else {
        spriteBytes += bytes.byteLength;
        entries.push({ id: s.id, hash: contentHash(bytes) });
      }
      console.log(
        `  ${s.id.padEnd(34)} ${s.width}×${s.height} ${s.format} ${(bytes.byteLength / 1024).toFixed(1)} KB`,
      );
    }

    if (ONLY) {
      console.log(`sprites: --only ${ONLY}: manifest not written, rerun without --only`);
      return;
    }
    for (const stale of [
      ...walk(SPRITE_DIR),
      ...walk(ICON_DIR).filter((p) => p.endsWith('.png')),
    ]) {
      if (outputs.has(stale)) continue;
      console.log(`  removed stale ${relative('.', stale)}`);
      rmSync(stale);
    }

    if (failures.length > 0) {
      for (const f of failures) console.error(`  ✗ ${f}`);
      console.error(`sprites: not writing ${MANIFEST}`);
      process.exitCode = 1;
      return;
    }
    const text = renderSpriteManifest(entries);
    writeFileSync(
      MANIFEST,
      await format(text, { ...(await resolveConfig(MANIFEST)), filepath: MANIFEST }),
    );
    console.log(
      `sprites: ${entries.length} sprite(s) ${(spriteBytes / 1024).toFixed(1)} KB (WebP q${WEBP.quality}), ` +
        `${list.filter((x) => !x.tool).length - entries.length} icon(s) ${(iconBytes / 1024).toFixed(1)} KB (PNG); wrote ${MANIFEST}`,
    );
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
