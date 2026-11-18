import { expect, test } from './fixtures';
import { startExploring } from './helpers/game';

test('phone: the open thread pauses walking; closing restores it', async ({ page }) => {
  await startExploring(page);
  await page.getByTestId('phone-icon').click();
  await expect(page.getByTestId('phone-thread')).toBeVisible();
  const before = await page.evaluate(() => window.__game!.player());
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__game!.player())).toEqual(before);
  await page.getByTestId('phone-close').click();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  expect((await page.evaluate(() => window.__game!.player())).x).toBeGreaterThan(before.x);
});

test('phone: switching language re-renders past messages', async ({ page }) => {
  await startExploring(page);
  await page.waitForFunction(() => window.__game!.state().delivered.includes('coldOpen.santa'));
  await page.getByTestId('phone-icon').click();
  const santa = page.getByTestId('msg-coldOpen.santa');
  await expect(santa).toContainText("I'm locked in my own office");
  await page.getByTestId('lang-select').selectOption('ru');
  await expect(santa).toContainText('я заперт в собственном кабинете');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await page.getByTestId('lang-select').selectOption('en');
  await expect(santa).toContainText("I'm locked in my own office");
});

test('phone: at real chat speed every line of a solve gets its preview bubble, in order', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  // Let the cold-open lines and their bubbles finish first.
  await page.waitForFunction(
    () => window.__game!.chatIdle() && !document.querySelector('[data-testid=phone-preview]'),
    undefined,
    {
      timeout: 60_000,
    },
  );
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __previews: string[] }).__previews = seen;
    new MutationObserver(() => {
      const id = document
        .querySelector('[data-testid=phone-preview]')
        ?.getAttribute('data-message');
      if (id && seen.at(-1) !== id) seen.push(id);
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
    window.__game!.dispatch({ type: 'stationSolved', id: 'engine' });
  });
  await page.waitForFunction(
    () => (window as unknown as { __previews: string[] }).__previews.includes('gag.snowallName'),
    undefined,
    { timeout: 40_000 },
  );
  const seen = await page.evaluate(
    () => (window as unknown as { __previews: string[] }).__previews,
  );
  expect(seen).toEqual(['fragment.engine', 'react.engine', 'gag.pipName', 'gag.snowallName']);
});

test('corner controls: language select and sound; the phone has neither', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  await page.getByTestId('lang-select').selectOption('ru');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  expect((await page.evaluate(() => window.__game!.state())).language).toBe('ru');
  await page.getByTestId('mute-button').click();
  expect((await page.evaluate(() => window.__game!.state())).muted).toBe(true);
  await page.getByTestId('phone-icon').click();
  await expect(
    page.getByTestId('phone-thread').locator('select, [data-testid=mute-button]'),
  ).toHaveCount(0);
});
