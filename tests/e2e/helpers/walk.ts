import type { Page } from '@playwright/test';
import type { Vec2 } from '../../../src/world/geometry';
import { CLEARING, COLLIDERS, PLAYER_RADIUS } from '../../../src/world/layout';
import { buildGrid, findPath } from '../../../src/world/pathfind';

const grid = buildGrid(PLAYER_RADIUS + 0.2, COLLIDERS, CLEARING);

type Key = 'KeyW' | 'KeyA' | 'KeyS' | 'KeyD';
/** The eight directions WASD can produce, as (angle → keys). */
const DIRS: { angle: number; keys: Key[] }[] = [
  { angle: 0, keys: ['KeyD'] },
  { angle: Math.PI / 4, keys: ['KeyD', 'KeyS'] },
  { angle: Math.PI / 2, keys: ['KeyS'] },
  { angle: (3 * Math.PI) / 4, keys: ['KeyA', 'KeyS'] },
  { angle: Math.PI, keys: ['KeyA'] },
  { angle: (-3 * Math.PI) / 4, keys: ['KeyA', 'KeyW'] },
  { angle: -Math.PI / 2, keys: ['KeyW'] },
  { angle: -Math.PI / 4, keys: ['KeyD', 'KeyW'] },
];

function keysToward(dx: number, dz: number): Set<Key> {
  const a = Math.atan2(dz, dx);
  let best = DIRS[0]!;
  let bestD = Infinity;
  for (const d of DIRS) {
    const diff = Math.abs(Math.atan2(Math.sin(a - d.angle), Math.cos(a - d.angle)));
    if (diff < bestD) {
      bestD = diff;
      best = d;
    }
  }
  return new Set(best.keys);
}

async function setKeys(page: Page, held: Set<Key>, want: Set<Key>) {
  for (const k of [...held]) if (!want.has(k)) await page.keyboard.up(k);
  for (const k of want) if (!held.has(k)) await page.keyboard.down(k);
  held.clear();
  for (const k of want) held.add(k);
}

export async function playerPos(page: Page): Promise<Vec2> {
  return page.evaluate(() => window.__game!.player());
}

/**
 * Walks Mary to `target` with real keyboard input (WASD), following a planned
 * route around colliders. Steers at a look-ahead point on the route, so a slow
 * (software-rendered) frame rate cannot make it zig-zag.
 */
export async function walkTo(page: Page, target: Vec2, tolerance = 0.8, timeoutMs = 60_000) {
  const path = findPath(grid, await playerPos(page), target);
  if (path.length === 0) throw new Error(`no walkable route to ${JSON.stringify(target)}`);
  const held = new Set<Key>();
  const deadline = Date.now() + timeoutMs;
  let progress = 0;
  let last = { x: Infinity, z: Infinity, at: Date.now() };
  let stuck = false;
  try {
    for (;;) {
      if (Date.now() > deadline)
        throw new Error(`walkTo timed out near path index ${progress}/${path.length}`);
      const p = await playerPos(page);
      // No progress for 0.6 s: follow the planned points closely for a while.
      if (Math.hypot(p.x - last.x, p.z - last.z) > 0.15) last = { ...p, at: Date.now() };
      else if (Date.now() - last.at > 600) {
        stuck = true;
        last = { ...p, at: Date.now() };
      }
      const end = path[path.length - 1]!;
      const toEnd = Math.hypot(end.x - p.x, end.z - p.z);
      if (toEnd < tolerance) break;
      // Closest route point at or after our progress, then look ~2.5 m further along.
      let best = progress;
      for (let i = progress; i < Math.min(path.length, progress + 8); i++) {
        const q = path[i]!;
        const b = path[best]!;
        if (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z)) best = i;
      }
      progress = best;
      let look = progress;
      const reach = stuck ? 0.9 : 2.2;
      while (look < path.length - 1) {
        const q = path[look]!;
        if (Math.hypot(q.x - p.x, q.z - p.z) > reach) break;
        look++;
      }
      if (stuck && look > progress + 1) stuck = false;
      const aim = toEnd < 2.5 ? end : path[look]!;
      await setKeys(page, held, keysToward(aim.x - p.x, aim.z - p.z));
      await page.waitForTimeout(20);
    }
  } finally {
    await setKeys(page, held, new Set());
  }
  await page.waitForTimeout(250);
  await settleNear(page, target, (t) => walkTo(page, t, tolerance, timeoutMs));
}

export async function doors(page: Page): Promise<Record<string, Vec2>> {
  return page.evaluate(() => window.__game!.doors());
}

/** Synthetic touch-type pointer events on the on-screen joystick. */
async function stick(
  page: Page,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  dx: number,
  dz: number,
) {
  await page.getByTestId('joystick').evaluate(
    (el, { type, dx, dz }) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      el.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 7,
          pointerType: 'touch',
          isPrimary: true,
          bubbles: true,
          clientX: cx + dx * 50,
          clientY: cy + dz * 50,
        }),
      );
    },
    { type, dx, dz },
  );
}

/** Walks Mary to `target` with the on-screen joystick (touch devices). */
export async function joystickTo(page: Page, target: Vec2, tolerance = 0.8, timeoutMs = 60_000) {
  const path = findPath(grid, await playerPos(page), target);
  if (path.length === 0) throw new Error(`no walkable route to ${JSON.stringify(target)}`);
  const deadline = Date.now() + timeoutMs;
  let progress = 0;
  let last = { x: Infinity, z: Infinity, at: Date.now() };
  let stuck = false;
  await stick(page, 'pointerdown', 0, 0);
  try {
    for (;;) {
      const p = await playerPos(page);
      if (Date.now() > deadline) {
        const why = await page.evaluate(() => ({
          input: window.__game!.inputEnabled(),
          overlay: window.__game!.state().overlay,
          knob: document.querySelector('.joystick-knob')?.getAttribute('style'),
          phone: !!document.querySelector('[data-testid=phone-thread]'),
          flow: window.__game!.state().flow,
        }));
        throw new Error(
          `joystickTo timed out at ${JSON.stringify(p)} heading for ${JSON.stringify(target)}; ${JSON.stringify(why)}`,
        );
      }
      // No progress for 0.6 s: follow the planned points closely for a while.
      if (Math.hypot(p.x - last.x, p.z - last.z) > 0.15) last = { ...p, at: Date.now() };
      else if (Date.now() - last.at > 600) {
        stuck = true;
        last = { ...p, at: Date.now() };
      }
      const end = path[path.length - 1]!;
      if (Math.hypot(end.x - p.x, end.z - p.z) < tolerance) break;
      let best = progress;
      for (let i = progress; i < Math.min(path.length, progress + 8); i++) {
        const q = path[i]!;
        const b = path[best]!;
        if (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z)) best = i;
      }
      progress = best;
      let look = progress;
      const reach = stuck ? 0.9 : 1.6;
      while (
        look < path.length - 1 &&
        Math.hypot(path[look]!.x - p.x, path[look]!.z - p.z) <= reach
      )
        look++;
      if (stuck && look > progress + 1) stuck = false;
      // Close to the target, aim straight at it (route points there can lie behind Mary).
      const toEnd = Math.hypot(end.x - p.x, end.z - p.z);
      const aim = toEnd < 2.5 ? end : path[look]!;
      const d = Math.hypot(aim.x - p.x, aim.z - p.z) || 1;
      // Analog: full tilt far away, gentle near the end so slow frames can't overshoot.
      const tilt = Math.min(1, Math.max(0.3, Math.hypot(end.x - p.x, end.z - p.z) / 4));
      await stick(page, 'pointermove', ((aim.x - p.x) / d) * tilt, ((aim.z - p.z) / d) * tilt);
      await page.waitForTimeout(25);
    }
  } finally {
    await stick(page, 'pointerup', 0, 0);
  }
  await page.waitForTimeout(250);
  await settleNear(page, target, (t) => joystickTo(page, t, tolerance, timeoutMs));
}

/** After stopping, Mary may have slid past the target; walk back if she ended up too far. */
async function settleNear(page: Page, target: Vec2, again: (t: Vec2) => Promise<void>, depth = 0) {
  const p = await playerPos(page);
  if (Math.hypot(target.x - p.x, target.z - p.z) > 1.4 && depth < 2) await again(target);
}
