import { gameStore } from '../game/gameStore';
import type { Vec2 } from './geometry';

/**
 * Input abstraction (T-011): a 2D move vector from the keyboard (WASD + arrows)
 * and, on touch devices, the joystick (T-012). +x is right, +z is towards the camera.
 */
const KEYS: Record<string, Vec2> = {
  KeyW: { x: 0, z: -1 },
  ArrowUp: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  ArrowDown: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  ArrowLeft: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
};

const held = new Set<string>();
const joystick: Vec2 = { x: 0, z: 0 };
/** Reasons walking is off right now (story beats, portrait pause…). Empty = walking allowed. */
const blockers = new Set<string>();

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/** World input is ignored while an overlay (puzzle, phone thread, approve screen) is open. */
function worldHasFocus(): boolean {
  const { overlay, phoneOpen } = gameStore.getState().session;
  return blockers.size === 0 && overlay === null && !phoneOpen;
}

let installed = false;
export function installKeyboard(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('keydown', (e) => {
    if (!(e.code in KEYS) || isTyping(e.target)) return;
    held.add(e.code);
    if (!worldHasFocus()) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    // Walking means the player is back in the world: drop focus left on a HUD
    // button (e.g. the phone icon after closing the chat), so Enter at a door
    // enters the hangar instead of pressing that button.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && active.closest('.hud'))
      active.blur();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => held.clear());
}

export function setJoystick(v: Vec2): void {
  joystick.x = v.x;
  joystick.z = v.z;
}

/** Cutscenes and the cold open's first beat disable walking. */
export function setWorldInputEnabled(on: boolean): void {
  setInputBlocked('story', !on);
}

export function setInputBlocked(reason: string, blocked: boolean): void {
  if (blocked) blockers.add(reason);
  else blockers.delete(reason);
}

export function isWorldInputEnabled(): boolean {
  return blockers.size === 0;
}

export function getMoveVector(): Vec2 {
  if (!worldHasFocus()) return { x: 0, z: 0 };
  let x = joystick.x;
  let z = joystick.z;
  for (const code of held) {
    const k = KEYS[code];
    if (k) {
      x += k.x;
      z += k.z;
    }
  }
  const len = Math.hypot(x, z);
  return len > 1 ? { x: x / len, z: z / len } : { x, z };
}
