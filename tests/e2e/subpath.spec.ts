import { expect, test } from './fixtures';

test('built site works from a sub-path', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  page.on('pageerror', (e) => failed.push(e.message));
  await page.goto('./');
  await expect(page.locator('canvas')).toBeVisible();
  expect(failed).toEqual([]);
});
