import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { STATION_IDS, type StationId } from '../../src/game/stationIds';
import { expect, test } from './fixtures';
import { animationsDone, enterStation, startExploring } from './helpers/game';

/**
 * axe-core on every screen outside the 3D canvas (T-080 box 1, ADR 0019): no serious or critical
 * issue. All of axe's rules run; only the impact is filtered.
 */
async function seriousIssues(page: Page): Promise<string[]> {
  await animationsDone(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.impact} ${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
}

test('axe: the intro card', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await expect(page.getByTestId('intro')).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);
});

test('axe: the forest HUD and the phone thread', async ({ page }) => {
  await startExploring(page);
  await expect(page.getByTestId('phone-icon')).toBeVisible();
  expect(await seriousIssues(page), 'forest HUD').toEqual([]);
  await page.getByTestId('phone-icon').click();
  await expect(page.getByTestId('phone-thread')).toBeVisible();
  await expect(page.getByTestId('msg-coldOpen.santa')).toBeVisible();
  expect(await seriousIssues(page), 'phone thread').toEqual([]);
});

test('axe: each puzzle overlay', async ({ page }) => {
  test.setTimeout(180_000);
  await startExploring(page);
  const open = (id: StationId) =>
    test.step(id, async () => {
      await enterStation(page, id, { walk: false });
      expect(await seriousIssues(page), id).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0);
    });
  const eight = STATION_IDS.filter((id) => id !== 'navigation');
  for (const id of eight) await open(id);
  // Navigation opens only after the other eight.
  await page.evaluate((ids) => {
    for (const id of ids) window.__game!.dispatch({ type: 'stationSolved', id });
  }, eight);
  await open('navigation');
});

test('axe: the ending card', async ({ page }) => {
  await startExploring(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game!.dispatch({ type: 'stationSolved', id });
    window.__game!.dispatch({ type: 'finaleChatDone' });
    window.__game!.dispatch({ type: 'fixApproved' });
  }, STATION_IDS);
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });
  await expect(page.getByTestId('ending-card')).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);
});
