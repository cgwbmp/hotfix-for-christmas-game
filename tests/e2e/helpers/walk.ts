import type { Page } from '@playwright/test';
import { resolveCircleBox, type Vec2 } from '../../../src/world/geometry';
import { CLEARING, COLLIDERS, PLAYER_RADIUS } from '../../../src/world/layout';
import { buildGrid, findPath } from '../../../src/world/pathfind';
import { steer, STEER_START, type SteerMemory } from './steer';

const grid = buildGrid(PLAYER_RADIUS + 0.2, COLLIDERS, CLEARING);

const fmt = (p: Vec2) => `(${p.x.toFixed(2)}, ${p.z.toFixed(2)})`;

/** The colliders Mary is touching (within 5 cm), for failure messages. */
function touching(p: Vec2): string {
  const hit = COLLIDERS.filter((b) => resolveCircleBox(p, PLAYER_RADIUS + 0.05, b));
  return hit.length ? hit.map((b) => `box at ${fmt(b)} ${b.hw}×${b.hd}`).join(', ') : 'none';
}

export async function playerPos(page: Page): Promise<Vec2> {
  return page.evaluate(() => window.__game!.player());
}

export async function doors(page: Page): Promise<Record<string, Vec2>> {
  return page.evaluate(() => window.__game!.doors());
}

type Device = 'keys' | 'stick';

interface DriveArgs {
  path: Vec2[];
  tolerance: number;
  timeoutMs: number;
  device: Device;
  push: number;
  start: SteerMemory;
}

interface DriveResult {
  status: 'go' | 'arrived' | 'stuck';
  frames: number;
  trace: string[];
}

/**
 * The in-page loop: once per frame, right after the game has moved Mary, `steer` decides and the
 * input goes in through the game's own listeners: key events on the window (input.ts) or touch
 * pointer events on the joystick (Joystick.tsx). Serialized into the page, so it refers to
 * nothing outside itself.
 */
async function driveInPage(steerFn: typeof steer, a: DriveArgs): Promise<DriveResult> {
  const game = window.__game!;
  const held = new Set<string>();
  const send = (type: 'keydown' | 'keyup', code: string) =>
    window.dispatchEvent(
      new KeyboardEvent(type, { code, key: code.slice(3).toLowerCase(), bubbles: true }),
    );
  const setKeys = (want: string[]) => {
    for (const k of [...held])
      if (!want.includes(k)) {
        send('keyup', k);
        held.delete(k);
      }
    for (const k of want)
      if (!held.has(k)) {
        send('keydown', k);
        held.add(k);
      }
  };
  /** The WASD keys nearest a direction (eight ways). */
  const keysFor = (v: { x: number; z: number }) => {
    if (Math.hypot(v.x, v.z) < 1e-6) return [];
    const k = Math.round(Math.atan2(v.z, v.x) / (Math.PI / 4));
    const ways = [['KeyD'], ['KeyD', 'KeyS'], ['KeyS'], ['KeyA', 'KeyS'], ['KeyA']];
    const back = [['KeyA'], ['KeyA', 'KeyW'], ['KeyW'], ['KeyD', 'KeyW'], ['KeyD']];
    return k >= 0 ? ways[k]! : back[4 + k]!;
  };
  const stick = (type: string, x: number, z: number) => {
    const el = document.querySelector<HTMLElement>('[data-testid=joystick]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        clientX: r.left + r.width / 2 + x * 50,
        clientY: r.top + r.height / 2 + z * 50,
      }),
    );
  };
  const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
  const trace: string[] = [];
  const t0 = performance.now();
  let memory = a.start;
  let frames = 0;
  let status: DriveResult['status'] = 'go';
  let sent = '';
  if (a.device === 'stick') stick('pointerdown', 0, 0);
  try {
    while (performance.now() - t0 < a.timeoutMs) {
      const now = await nextFrame();
      frames++;
      const p = game.player();
      const d = steerFn(memory, { x: p.x, z: p.z }, now, a.path, a.tolerance, a.push);
      memory = d.memory;
      if (a.device === 'keys') setKeys(keysFor(d.input));
      else {
        const key = `${d.input.x.toFixed(3)} ${d.input.z.toFixed(3)}`;
        if (key !== sent) stick('pointermove', d.input.x, d.input.z);
        sent = key;
      }
      const aim = d.aim ? `aim (${d.aim.x.toFixed(2)}, ${d.aim.z.toFixed(2)})` : 'stop';
      trace.push(
        `${Math.round(now - t0)} ms (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) ${aim}${memory.stuck ? ' stuck' : ''}`,
      );
      if (trace.length > 10) trace.shift();
      status = d.status;
      if (status !== 'go') break;
    }
  } finally {
    setKeys([]);
    if (a.device === 'stick') stick('pointerup', 0, 0);
  }
  return { status, frames, trace };
}

/**
 * Walks Mary to `target` along a planned route around the colliders, steering once per frame
 * inside the page (`steer.ts`, T-089), and returns once she stands still within `tolerance`.
 * If she stops making progress, the route is planned again from where she is.
 */
async function walk(
  page: Page,
  target: Vec2,
  device: Device,
  tolerance: number,
  timeoutMs: number,
) {
  const deadline = Date.now() + timeoutMs;
  const notes: string[] = [];
  let path: Vec2[] = [];
  for (let attempt = 0; attempt < 4 && Date.now() < deadline; attempt++) {
    const from = await playerPos(page);
    path = findPath(grid, from, target);
    if (path.length === 0)
      throw new Error(
        `no walkable route from ${fmt(from)} to ${fmt(target)}; touching: ${touching(from)}`,
      );
    const args: DriveArgs = {
      path,
      tolerance,
      timeoutMs: deadline - Date.now(),
      device,
      push: device === 'keys' ? 1 : 0.6,
      start: STEER_START,
    };
    const r = await page.evaluate<DriveResult>(
      `(${driveInPage.toString()})(${steer.toString()}, ${JSON.stringify(args)})`,
    );
    if (r.status === 'arrived') return;
    notes.push(
      `attempt ${attempt + 1}: ${r.status} after ${r.frames} frames\n  ${r.trace.join('\n  ')}`,
    );
  }
  const p = await playerPos(page);
  const why = await page.evaluate(() => ({
    input: window.__game!.inputEnabled(),
    overlay: window.__game!.state().overlay,
    phone: !!document.querySelector('[data-testid=phone-thread]'),
    flow: window.__game!.state().flow,
  }));
  throw new Error(
    [
      `walk (${device}) did not arrive: at ${fmt(p)} heading for ${fmt(target)}; touching: ${touching(p)}; ${JSON.stringify(why)}`,
      `route: ${path.map(fmt).join(' ')}`,
      ...notes,
    ].join('\n'),
  );
}

/**
 * Walks Mary to `target` with the WASD keys. The key events are dispatched in the page, once per
 * frame, into the game's keyboard listener; trusted key presses are covered by the cold-open and
 * phone specs.
 */
export async function walkTo(page: Page, target: Vec2, tolerance = 0.8, timeoutMs = 60_000) {
  await walk(page, target, 'keys', tolerance, timeoutMs);
}

/** Walks Mary to `target` with the on-screen joystick (touch devices). */
export async function joystickTo(page: Page, target: Vec2, tolerance = 0.8, timeoutMs = 60_000) {
  await page.getByTestId('joystick').waitFor();
  await walk(page, target, 'stick', tolerance, timeoutMs);
}
