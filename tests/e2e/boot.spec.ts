import { expect, test } from './fixtures';

/** Approximation of Chrome DevTools' "Fast 4G" preset. */
const FAST_4G = {
  latency: 60,
  downloadThroughput: (9 * 1024 * 1024) / 8,
  uploadThroughput: (1.5 * 1024 * 1024) / 8,
};

test('time to playable on throttled Fast 4G is within budget (≤ 10 s)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP network throttling is Chromium-only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...FAST_4G });
  // "Time to playable" is the intro card up with its button clickable (owner, 2026-12-01, ADR 0021
  // and ADR 0027). The forest then finishes loading and compiling its shaders behind the card
  // (`sceneReady()`); that is logged and held to a loose bound, so a warm-up that never finishes
  // still fails.
  const t0 = Date.now();
  await page.goto('/');
  await expect(page.getByTestId('intro-start')).toBeEnabled({ timeout: 30_000 });
  await page.getByTestId('intro-start').click({ trial: true });
  const toCard = Date.now() - t0;
  // The card replaced the inline loader when it mounted.
  await expect(page.locator('#boot')).toHaveCount(0);
  await page.waitForFunction(() => window.__game?.sceneReady(), undefined, { timeout: 60_000 });
  const toForest = Date.now() - t0;
  const bytes = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .reduce((n, e) => n + ((e as PerformanceResourceTiming).transferSize || 0), 0),
  );
  console.info(
    `time to playable (Fast 4G, vite preview with gzip): intro card clickable ${toCard} ms, forest ready ${toForest} ms, ${Math.round(bytes / 1024)} KB transferred`,
  );
  expect(toCard).toBeLessThanOrEqual(10_000);
  expect(toForest, 'forest ready (shader warm-up done)').toBeLessThanOrEqual(30_000);
});

test('without WebGL 2 the game shows a friendly page instead of crashing', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === 'webgl2') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  await page.goto('/');
  await expect(page.getByTestId('no-webgl')).toBeVisible();
  await expect(page.locator('#boot')).toHaveCount(0);
});
