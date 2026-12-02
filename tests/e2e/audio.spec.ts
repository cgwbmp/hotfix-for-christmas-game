import { expect, test } from './fixtures';
import { pressIntro } from './helpers/game';

test.use({ launchOptions: { args: ['--autoplay-policy=user-gesture-required'] } });

test('audio: locked until the intro card is pressed, running after, no console errors', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  // The card is the first gesture (T-091): no context and no "Tap for sound" behind it.
  expect(await page.evaluate(() => window.__game!.audioState())).toBe('none');
  await expect(page.getByTestId('intro')).toBeVisible();
  await expect(page.getByTestId('sound-hint')).toHaveCount(0);
  // A click on the card's backdrop is not the card's button: window gestures only resume a
  // context that exists.
  await page.mouse.click(200, 200);
  expect(await page.evaluate(() => window.__game!.audioState())).toBe('none');
  await pressIntro(page);
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  await expect(page.getByTestId('sound-hint')).toHaveCount(0);
});

test('audio: a saved mute stays muted after unlock; layers match progress', async ({ page }) => {
  await page.goto('/');
  await pressIntro(page);
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  await page.getByTestId('mute-button').click();
  await expect(page.getByTestId('mute-button')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.__game!.dispatch({ type: 'stationSolved', id: 'engine' }));
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
  expect(await page.evaluate(() => window.__game!.state().muted)).toBe(true);
  await pressIntro(page);
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  expect(await page.evaluate(() => window.__game!.state().muted)).toBe(true);
  expect(await page.evaluate(() => window.__game!.musicLayers())).toBe(1);
});
