import { expect, test } from './fixtures';
import { gameState, startExploring, walkToStation } from './helpers/game';

test('finale: nine solved → reveal → finale chat → approve at the door → 15 s takeoff → final card', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await startExploring(page);
  await page.evaluate(() => {
    for (const id of [
      'engine',
      'stabilizers',
      'gift-list',
      'stealth',
      'route',
      'filter',
      'weather',
      'comms',
      'navigation',
    ] as const)
      window.__game!.dispatch({ type: 'stationSolved', id });
  });
  // The redaction lifted: the nameplate now shows the name.
  await expect(page.getByTestId('nameplate-navigation')).toContainText('Nova', { timeout: 10_000 });
  await page.waitForFunction(() => window.__game!.state().flow === 'approveFix', undefined, {
    timeout: 60_000,
  });
  expect((await gameState(page)).delivered).toContain('finale.pipOwn');

  await walkToStation(page, 'cabin');
  await expect(page.getByTestId('enter-button')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.getByTestId('approve-button').click();

  const t0 = Date.now();
  expect((await gameState(page)).flow).toBe('ending');
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });
  const ms = Date.now() - t0;
  console.info(`takeoff cutscene: ${ms} ms`);
  expect(ms).toBeGreaterThanOrEqual(14_000);
  expect(ms).toBeLessThanOrEqual(16_000);
  await expect(page.getByTestId('ending-card')).toBeVisible();
  await expect(page.getByTestId('ending-card')).toContainText('You saved Christmas!');

  // After a reload the forest stays finished and the card reopens from the HUD.
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
  expect((await gameState(page)).flow).toBe('ended');
  await page.getByTestId('ending-reopen').click();
  await expect(page.getByTestId('ending-card')).toBeVisible();
});

test('start over clears the save after a confirm', async ({ page }) => {
  await startExploring(page);
  await page.evaluate(() => {
    for (const id of [
      'engine',
      'stabilizers',
      'gift-list',
      'stealth',
      'route',
      'filter',
      'weather',
      'comms',
      'navigation',
    ] as const)
      window.__game!.dispatch({ type: 'stationSolved', id });
    window.__game!.dispatch({ type: 'finaleChatDone' });
    window.__game!.dispatch({ type: 'fixApproved' });
  });
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });
  await page.getByTestId('start-over').click();
  await page.getByTestId('start-over-yes').click();
  await page.waitForFunction(() => window.__game?.sceneReady());
  const s = await gameState(page);
  expect(s.flow).toBe('coldOpen');
  expect(s.solved).toEqual([]);
});
