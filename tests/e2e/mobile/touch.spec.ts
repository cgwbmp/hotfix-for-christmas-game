import { expect, test } from '../fixtures';
import { animationsDone, startExploring } from '../helpers/game';
import { doors, joystickTo } from '../helpers/walk';

test('touch: walk to a hangar with the joystick and tap "Enter hangar"', async ({ page }) => {
  await startExploring(page);
  await expect(page.getByTestId('joystick')).toBeVisible();
  const d = await doors(page);
  await joystickTo(page, d.stabilizers!);
  await page.getByTestId('enter-button').tap();
  await expect(page.getByTestId('puzzle-overlay')).toHaveAttribute('data-station', 'stabilizers');
});

test('touch: portrait shows the rotate prompt and pauses; landscape resumes', async ({ page }) => {
  await startExploring(page);
  // The intro card's tap is the first tap, so Android Chrome went fullscreen (T-012; not iOS).
  // Headless Chromium cannot resize a fullscreen window to emulate the turn
  // (Browser.setWindowBounds), so leave it first.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const landscape = page.viewportSize()!;
  await page.setViewportSize({ width: landscape.height, height: landscape.width });
  await expect(page.getByTestId('rotate-prompt')).toBeVisible();
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(false);
  await page.setViewportSize(landscape);
  await expect(page.getByTestId('rotate-prompt')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(true);
});

test('touch at 640×360: the preview bubble never covers the joystick or the Enter button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await startExploring(page);
  const d = await doors(page);
  await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d.engine!);
  await expect(page.getByTestId('enter-button')).toBeVisible();
  await expect(page.getByTestId('phone-preview')).toBeVisible({ timeout: 15_000 });
  const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (let i = 0; i < 3; i++) {
    const preview = await page.getByTestId('phone-preview').boundingBox();
    if (preview) {
      expect(overlap(preview, (await page.getByTestId('enter-button').boundingBox())!)).toBe(false);
      expect(overlap(preview, (await page.getByTestId('joystick').boundingBox())!)).toBe(false);
    }
    await page.waitForTimeout(700);
  }
});

test('touch: two quick taps on a puzzle piece both count', async ({ page }) => {
  await startExploring(page);
  const d = await doors(page);
  await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d.engine!);
  await page.getByTestId('enter-button').tap();
  await expect(page.getByTestId('puzzle-overlay')).toBeVisible();
  const tile = page.getByTestId('tile-0');
  const before = Number(await tile.getAttribute('data-rotation'));
  // The board settles in after the overlay opens (T-062); tap where the tile has come to rest.
  await animationsDone(page);
  const box = (await tile.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tile).toHaveAttribute('data-rotation', String((before + 2) % 4));
});
