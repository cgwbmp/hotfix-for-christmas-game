import { expect, test } from './fixtures';

test('page loads with a canvas, no console errors or warnings, same-origin only', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(500);
});
