import { expect, test } from './fixtures';
import { startExploring } from './helpers/game';

test('desktop with a mouse: no joystick, no rotate prompt', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await startExploring(page);
  await expect(page.getByTestId('joystick')).toHaveCount(0);
  await expect(page.getByTestId('rotate-prompt')).toHaveCount(0);
});
