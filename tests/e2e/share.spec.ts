import { writeFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { startExploring } from './helpers/game';

test('end screen: no share or credits buttons; the share picture still renders at 1200×630', async ({
  page,
}, info) => {
  await startExploring(page);
  await page.evaluate(() => {
    const g = window.__game!;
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
      g.dispatch({ type: 'stationSolved', id });
    g.dispatch({ type: 'finaleChatDone' });
    g.dispatch({ type: 'fixApproved' });
  });
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });

  // Owner decision (2026-11-18): the end screen keeps only "Start over" and "Close".
  const card = page.getByTestId('ending-card');
  await expect(card).toBeVisible();
  await expect(page.getByTestId('share-button')).toHaveCount(0);
  await expect(card.getByRole('button')).toHaveCount(2);

  const pic = await page.evaluate(() => window.__game!.sharePicture());
  expect(pic).toMatchObject({ width: 1200, height: 630 });
  expect(pic.bytes).toBeGreaterThan(50_000);
  if (process.env.SHARE_PNG_DIR) {
    writeFileSync(
      `${process.env.SHARE_PNG_DIR}/share-${info.project.name}.png`,
      Buffer.from(pic.dataUrl.split(',')[1]!, 'base64'),
    );
  }
});
