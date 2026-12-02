import type { Page } from '@playwright/test';
import type { StationId } from '../../../src/game/stations';
import { doors, walkTo } from './walk';

/**
 * Presses the intro card's "I'm not Santa" with a real click, the gesture that unlocks sound
 * (T-091, ADR 0021), and waits until the story has started: the granted beat is over and the
 * forest is ready.
 */
export async function pressIntro(page: Page) {
  await page.getByTestId('intro-start').click();
  await page.waitForFunction(() => window.__game?.introPhase() === 'done');
}

/**
 * Waits until the HUD's one-off animations are over: the overlay and card pops, a puzzle board
 * settling in and the closing copies (T-062, up to 180 ms). Endless loops (typing dots, idle
 * sprites) keep running. Needed before reading a piece's box for raw mouse or touch input.
 */
export async function animationsDone(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
}

/**
 * Watches the page once the forest counts as ready; call before `goto`. The forest is ready only
 * once every model has loaded and every shader it needs has compiled behind the intro card
 * (ADR 0027), so no shader program should link after that. A late link is a main-thread compile
 * mid-game: it held the thread for 3.4–4.6 s on software WebGL (T-089). Also notes the longest gap
 * between animation frames since then, which shows a freeze whatever its cause.
 */
export async function watchAfterReady(page: Page) {
  await page.addInitScript(() => {
    const ready = () => !!window.__game?.sceneReady();
    window.__lateShaderLinks = 0;
    window.__longestFrame = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      if (ready()) window.__lateShaderLinks = (window.__lateShaderLinks ?? 0) + 1;
      return link.call(this, program);
    };
    let last: number | null = null;
    const tick = (now: number) => {
      if (ready()) {
        if (last !== null) window.__longestFrame = Math.max(window.__longestFrame ?? 0, now - last);
        last = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Since the forest was ready: shader programs linked and the longest frame gap (ms). */
export async function afterReady(page: Page): Promise<{ links: number; longestFrame: number }> {
  return page.evaluate(() => ({
    links: window.__lateShaderLinks ?? 0,
    longestFrame: Math.round(window.__longestFrame ?? 0),
  }));
}

/** Loads the game past the intro card and the cold open, with fast chat. */
export async function startExploring(page: Page, opts: { demo?: boolean } = {}) {
  await page.goto('/');
  await pressIntro(page);
  await page.evaluate((demo) => {
    window.__game!.setChatSpeed(20);
    window.__game!.setDemoPuzzles(demo);
    window.__game!.dispatch({ type: 'coldOpenDone' });
  }, opts.demo ?? false);
}

/** A sensible walking order around the clearing, for the full runs. */
export const ORDER: StationId[] = [
  'stabilizers',
  'gift-list',
  'stealth',
  'route',
  'filter',
  'engine',
  'weather',
  'comms',
  'navigation',
];

export async function walkToStation(page: Page, id: StationId | 'cabin') {
  const d = await doors(page);
  await walkTo(page, d[id]!);
}

export async function reloadGame(page: Page) {
  await page.reload();
  await pressIntro(page);
}

/**
 * Gets to a hangar door (walking with real keys, or teleporting for puzzle-only
 * tests) and enters with the Enter key.
 */
export async function enterStation(page: Page, id: StationId, opts: { walk?: boolean } = {}) {
  if (opts.walk ?? true) await walkToStation(page, id);
  else {
    const d = (await doors(page))[id]!;
    await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d);
    // The door Mary is at is worked out each frame (ProximityWatcher). After a jump from another
    // door its button is still up with the old door, which the game rightly refuses to enter, so
    // let two frames run first (seen in WebKit, whose frames are slower).
    await page.evaluate(
      () =>
        new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))),
    );
  }
  await page.getByTestId('enter-button').waitFor();
  await page.keyboard.press('Enter');
  await page.getByTestId('puzzle-overlay').waitFor();
}

export async function gameState(page: Page) {
  return page.evaluate(() => window.__game!.state());
}
