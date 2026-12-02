import { describe, expect, it } from 'vitest';
import { ANIM_FPS } from './animClock';
import { facingToward, stepWatchYaw, WATCH_CAMERA, wrapAngle } from './watchCamera';

const deg = (d: number) => (d * Math.PI) / 180;
const step = 1 / ANIM_FPS;

describe("Snowall's pole camera follows Mary (2026-11-29)", () => {
  it('faces a point the way Mary faces: 0 is +z, +x is a quarter turn', () => {
    const pole = { x: 8.2, z: 3.6 };
    expect(facingToward(pole, { x: 8.2, z: 8 })).toBeCloseTo(0, 9);
    expect(facingToward(pole, { x: 12, z: 3.6 })).toBeCloseTo(Math.PI / 2, 9);
    expect(facingToward(pole, { x: 4, z: 3.6 })).toBeCloseTo(-Math.PI / 2, 9);
    expect(Math.abs(facingToward(pole, { x: 8.2, z: 0 })!)).toBeCloseTo(Math.PI, 9);
    // Lens along +z turned by the yaw lands on the point.
    const yaw = facingToward(pole, { x: 10, z: 6 })!;
    expect(Math.sin(yaw) / Math.cos(yaw)).toBeCloseTo(1.8 / 2.4, 9);
  });

  it('holds when she stands under it', () => {
    expect(facingToward({ x: 0, z: 0 }, { x: 0.1, z: 0.1 })).toBeNull();
  });

  it('turns at most 10° per 12 FPS step, and lands exactly once close', () => {
    expect(WATCH_CAMERA.rate * step).toBeCloseTo(deg(10), 9);
    expect(stepWatchYaw(0, deg(90), step, false)).toBeCloseTo(deg(10), 9);
    expect(stepWatchYaw(0, deg(-90), step, false)).toBeCloseTo(deg(-10), 9);
    expect(stepWatchYaw(0, deg(4), step, false)).toBeCloseTo(deg(4), 9);
    // Two missed steps make up 20°; a long stall only the capped quarter second (30°).
    expect(stepWatchYaw(0, deg(90), 2 * step, false)).toBeCloseTo(deg(20), 9);
    expect(stepWatchYaw(0, deg(90), 5, false)).toBeCloseTo(deg(30), 9);
    // A half turn takes 18 steps (1.5 s).
    let yaw = 0;
    let n = 0;
    while (Math.abs(yaw - Math.PI) > 1e-9 && n < 100) {
      yaw = Math.abs(stepWatchYaw(yaw, Math.PI, step, false));
      n++;
    }
    expect(n).toBe(18);
  });

  it('wraps round ±π the short way', () => {
    // From 170° to −170° is 20° the short way, through 180°, not 340° back.
    const a = stepWatchYaw(deg(170), deg(-170), step, false);
    expect(a).toBeCloseTo(deg(180), 9);
    const b = stepWatchYaw(a, deg(-170), step, false);
    expect(b).toBeCloseTo(deg(-170), 9);
    // And back the other way.
    expect(stepWatchYaw(deg(-175), deg(175), step, false)).toBeCloseTo(deg(175), 9);
    // The yaw stays in −π..π however long it spins.
    let yaw = 0;
    for (let i = 0; i < 200; i++) {
      yaw = stepWatchYaw(yaw, wrapAngle(yaw + deg(90)), step, false);
      expect(Math.abs(yaw)).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
    expect(wrapAngle(deg(540))).toBeCloseTo(deg(180), 9);
    expect(wrapAngle(deg(-200))).toBeCloseTo(deg(160), 9);
  });

  it('with reduced motion, holds for small moves and snaps onto her for large ones', () => {
    expect(stepWatchYaw(0, deg(15), step, true)).toBe(0);
    expect(stepWatchYaw(0, deg(25), step, true)).toBeCloseTo(deg(25), 9);
    expect(stepWatchYaw(deg(175), deg(-170), step, true)).toBe(deg(175));
  });
});
