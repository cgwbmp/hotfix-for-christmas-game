import { expect, test } from './fixtures';
import { startExploring } from './helpers/game';
import { doors } from './helpers/walk';

test('edge arrows point at unsolved hangars out of view, and hide when they are on screen or solved', async ({
  page,
}) => {
  await startExploring(page);
  // From the sleigh (top-left), the bottom-row comms hangar is off screen.
  const arrow = page.getByTestId('edge-arrow-comms');
  await expect(arrow).toHaveAttribute('data-visible', 'true');
  await expect(page.getByTestId('edge-arrow-navigation')).not.toHaveAttribute(
    'data-visible',
    'true',
  );
  const d = await doors(page);
  await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d.comms!);
  await expect(arrow).toHaveAttribute('data-visible', 'false');
  await page.evaluate(() => {
    window.__game!.dispatch({ type: 'stationSolved', id: 'comms' });
    window.__game!.teleport(-16, -8.5);
  });
  await expect(arrow).toHaveAttribute('data-visible', 'false');
});
