import { expect, test } from './fixtures';

test.use({ launchOptions: { args: ['--autoplay-policy=user-gesture-required'] } });

test('audio: locked until the first gesture, running after, no console errors', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  expect(await page.evaluate(() => window.__game!.audioState())).toBe('none');
  await expect(page.getByTestId('sound-hint')).toBeVisible();
  await page.mouse.click(200, 200);
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  await expect(page.getByTestId('sound-hint')).toHaveCount(0);
});

test('audio: a saved mute stays muted after unlock; layers match progress', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  await page.getByTestId('mute-button').click();
  await expect(page.getByTestId('mute-button')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.__game!.dispatch({ type: 'stationSolved', id: 'engine' }));
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
  expect(await page.evaluate(() => window.__game!.state().muted)).toBe(true);
  await page.mouse.click(200, 200);
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  expect(await page.evaluate(() => window.__game!.state().muted)).toBe(true);
  expect(await page.evaluate(() => window.__game!.musicLayers())).toBe(1);
});
