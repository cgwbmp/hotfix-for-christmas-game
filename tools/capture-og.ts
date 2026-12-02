/**
 * Renders the static Open Graph image, public/og-image.jpg (T-059). Run: pnpm og
 *
 * Title-only and language-neutral (owner, 2026-11-20): the forest from the share picture's camera
 * (src/share/capture.ts) at the start of the game, with no ending line and nothing solved, and the
 * game's clay emblem (the app icon's hangar, `og/emblem` in src/debug/capture/sprites.tsx) in the
 * middle. No words: the preview card's own title text names the game, so the image needs no
 * language. Starts a Vite dev server on port 5932 and drives headless Chromium (Playwright is used
 * only as a browser, owner 2026-11-20). Encoded as a 1200 × 630 JPEG.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const PORT = 5932;
const OUT = 'public/og-image.jpg';
const W = 1200;
const H = 630;
const EMBLEM = 'og/emblem';

interface HookWindow {
  __game?: { sceneReady(): boolean; dispatch(event: { type: string }): void };
  __capture?: {
    ready: boolean;
    list(): { id: string; width: number; supersample: number }[];
    render(id: string): Promise<string>;
  };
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
  try {
    // The forest, as the share picture frames it, before anything is solved.
    const game = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      locale: 'en-US',
      // Reduced motion holds the stepped animations still, so reruns give the same frame.
      reducedMotion: 'reduce',
    });
    await game.goto(`http://127.0.0.1:${PORT}/`);
    await game.waitForFunction(() => (window as unknown as HookWindow).__game?.sceneReady(), null, {
      timeout: 180_000,
    });
    await game.evaluate(() =>
      (window as unknown as HookWindow).__game!.dispatch({ type: 'coldOpenDone' }),
    );
    await game.waitForTimeout(3000);
    const forest = await game.evaluate(async () => {
      // The same module instance the app registered its renderer with (served by the dev server).
      const url = '/src/share/capture.ts';
      const { renderForest } = (await import(url)) as { renderForest(): ImageData | null };
      const img = renderForest();
      if (!img) return null;
      let s = '';
      for (let i = 0; i < img.data.length; i += 0x8000)
        s += String.fromCharCode(...img.data.subarray(i, i + 0x8000));
      return { width: img.width, height: img.height, rgba: btoa(s) };
    });
    if (!forest || forest.width !== W || forest.height !== H) {
      throw new Error(
        `og: forest render is ${forest?.width}×${forest?.height}, expected ${W}×${H}`,
      );
    }

    // The clay emblem, rendered by the sprite capture page.
    const cap = await browser.newPage({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 1,
    });
    await cap.goto(`http://127.0.0.1:${PORT}/?capture=sprites`);
    await cap.waitForFunction(
      () => (window as unknown as HookWindow).__capture?.ready === true,
      null,
      {
        timeout: 120_000,
      },
    );
    const def = (
      await cap.evaluate(() => (window as unknown as HookWindow).__capture!.list())
    ).find((s) => s.id === EMBLEM);
    if (!def) throw new Error(`og: ${EMBLEM} is not in the capture list`);
    const big = def.width * def.supersample;
    const emblemRaw = Buffer.from(
      await cap.evaluate((id) => (window as unknown as HookWindow).__capture!.render(id), EMBLEM),
      'base64',
    );
    const emblem = await sharp(emblemRaw, { raw: { width: big, height: big, channels: 4 } })
      .resize(def.width, def.width, { kernel: 'lanczos3' })
      .png()
      .toBuffer();

    const jpeg = await sharp(Buffer.from(forest.rgba, 'base64'), {
      raw: { width: W, height: H, channels: 4 },
    })
      .composite([
        { input: emblem, left: (W - def.width) / 2, top: Math.round((H - def.width) / 2) },
      ])
      .removeAlpha()
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();
    writeFileSync(OUT, jpeg);
    console.log(`og: wrote ${OUT}, ${W}×${H}, ${(jpeg.byteLength / 1024).toFixed(1)} KB`);
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
