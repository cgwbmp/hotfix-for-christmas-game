import { expect, test } from './fixtures';

test.describe('first-load language', () => {
  test.describe('ru-RU browser', () => {
    test.use({ locale: 'ru-RU' });
    test('shows Russian', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
      await expect(page).toHaveTitle('Хотфикс для Рождества');
    });
  });

  test.describe('en-US browser', () => {
    test.use({ locale: 'en-US' });
    test('shows English', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page).toHaveTitle('Hotfix for Christmas');
    });
  });
});
