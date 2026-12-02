// Throwaway: open a page on the scratch Vite server, wait for window.__done, print window.__info,
// optionally screenshot the canvas. Usage: node shoot.mjs <path?query> [out.png] [w] [h]
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const [url, out, w = '1024', h = '1024'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() !== 'debug') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('requestfailed', (r) => { if (!r.url().startsWith('http://127.0.0.1')) console.log('[blocked]', r.url()); });
await page.route((u) => !u.href.startsWith('http://127.0.0.1:5791'), (r) => r.abort());
await page.goto('http://127.0.0.1:5791/' + url);
await page.waitForFunction(() => window.__done === true, null, { timeout: 280000 });
const info = await page.evaluate(() => window.__info);
if (info !== undefined) console.log(JSON.stringify(info));
if (out) await page.locator('#out').or(page.locator('canvas').first()).first().screenshot({ path: out });
await browser.close();
