import { describe, expect, it } from 'vitest';
import { ANIM_FPS } from './animClock';
import {
  COLD_OPEN_LOOK,
  COLD_OPEN_RETURN,
  PLAY_START,
  REACT_WAIT_MS,
  SANTA_HOLD_MS,
  pathMs,
  sampleCamera,
  type CameraKey,
  type CameraShot,
} from './cameraPath';
import { DISTANCE, LEAD, PITCH, stepLead } from './cameraState';
import {
  CUT_S,
  CUTSCENE_MS,
  LIFT_S,
  SANTA_CHEST,
  TAKEOFF_CAMERA,
  cutscenePose,
  hidesTeam,
} from './cutscene';
import { pineInstances } from './forestDressing';
import {
  CABIN,
  CAMERA_BOUNDS,
  HANGAR,
  hangarToWorld,
  HANGARS,
  SNOWALL_POLES,
  START,
  treeRing,
} from './layout';
import { PLAQUE_MOUNT } from './setPieces';
import { SNOW_HEIGHT } from './terrain';
import { SCRIPT } from '../game/script';

const PATHS: Record<string, readonly CameraKey[]> = {
  takeoff: TAKEOFF_CAMERA,
  coldOpenLook: COLD_OPEN_LOOK,
  coldOpenReturn: COLD_OPEN_RETURN,
};

/** The play camera's vertical field of view (src/app/App.tsx), half, in radians. */
const HALF_FOV = (20 * Math.PI) / 180;

/** A world point in normalized device coordinates (−1..1) for a camera shot, as CameraRig sets it. */
function ndc(shot: CameraShot, p: { x: number; y: number; z: number }, aspect: number) {
  const d = DISTANCE * shot.zoom;
  const rel = {
    x: p.x - shot.x,
    y: p.y - Math.sin(PITCH) * d,
    z: p.z - (shot.z + Math.cos(PITCH) * d),
  };
  const depth = -Math.sin(PITCH) * rel.y - Math.cos(PITCH) * rel.z;
  const up = Math.cos(PITCH) * rel.y - Math.sin(PITCH) * rel.z;
  const k = depth * Math.tan(HALF_FOV);
  return { x: rel.x / (k * aspect), y: up / k, depth };
}

const frames = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * ANIM_FPS) + 1 }, (_, f) => from + f / ANIM_FPS);

describe('camera paths (data)', () => {
  it.each(Object.entries(PATHS))('%s starts at 0 and its times only go forward', (_, path) => {
    expect(path[0]![0]).toBe(0);
    for (let i = 1; i < path.length; i++) expect(path[i]![0]).toBeGreaterThan(path[i - 1]![0]);
    for (const k of path) expect(k[3]).toBeGreaterThan(0.25);
  });

  it('the takeoff path lasts the 15 s cutscene and cuts on frames of the stepped clock', () => {
    expect(pathMs(TAKEOFF_CAMERA)).toBe(CUTSCENE_MS);
    const cuts = TAKEOFF_CAMERA.filter((k) => k[4] === 'cut');
    expect(cuts.map((k) => k[0])).toEqual([CUT_S * 1000]);
    // Reduced motion cuts at every key it keeps.
    const held = TAKEOFF_CAMERA.filter((k) => k[4] !== 'via');
    for (const k of held) expect(Number.isInteger((k[0] / 1000) * ANIM_FPS)).toBe(true);
  });

  it('the cold open lets Mary walk within 30 s', () => {
    const lines = SCRIPT.find((b) => b.trigger.type === 'coldOpen')!.messages;
    const pullOutLine = lines.findIndex((m) => m.id === 'coldOpen.snowall');
    const chatMs = lines.slice(0, pullOutLine + 1).reduce((s, m) => s + m.delayMs, 0);
    // src/app/coldOpen.ts: 1.8 s to read the last line, or (a slow load) until the look across has
    // held on Santa, then the return path.
    const lookEnd = lines[0]!.delayMs + REACT_WAIT_MS + pathMs(COLD_OPEN_LOOK) + SANTA_HOLD_MS;
    expect(Math.max(chatMs + 1800, lookEnd) + pathMs(COLD_OPEN_RETURN)).toBeLessThan(15_000);
    // The look path has reached Santa's window by the time the chat closes.
    expect(pathMs(COLD_OPEN_LOOK)).toBeLessThan(chatMs + 1800 - lines[0]!.delayMs);
    // Both ends meet: the return starts where the look holds, and ends where the play camera
    // aims with Mary at her start (clamped inside CAMERA_BOUNDS, as CameraRig does).
    expect(COLD_OPEN_RETURN[0]!.slice(1, 4)).toEqual(COLD_OPEN_LOOK.at(-1)!.slice(1, 4));
    expect(COLD_OPEN_RETURN.at(-1)!.slice(1, 4)).toEqual([PLAY_START.x, PLAY_START.z, 1]);
    const k = (PLAY_START.x / CAMERA_BOUNDS.rx) ** 2 + (PLAY_START.z / CAMERA_BOUNDS.rz) ** 2;
    expect(k).toBeCloseTo(
      Math.min(1, (START.x / CAMERA_BOUNDS.rx) ** 2 + (START.z / CAMERA_BOUNDS.rz) ** 2),
    );
  });
});

describe('sampleCamera', () => {
  const path: CameraKey[] = [
    [0, 0, 0, 1],
    [1000, 10, 0, 1],
    [2000, 10, 5, 2, 'via'],
    [3000, 20, 5, 1],
    [4000, -5, 0, 1, 'cut'],
    [5000, 0, 0, 1, 'still'],
  ];

  it('passes through its keys, holds before and after, and never overshoots', () => {
    expect(sampleCamera(path, -50)).toMatchObject({ x: 0, z: 0, zoom: 1 });
    expect(sampleCamera(path, 1000)).toMatchObject({ x: 10, z: 0, zoom: 1 });
    expect(sampleCamera(path, 9000)).toMatchObject({ x: -5, z: 0, zoom: 1 });
    for (let ms = 0; ms <= 3000; ms += 25) {
      const s = sampleCamera(path, ms);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(20);
      expect(s.zoom).toBeLessThanOrEqual(2);
    }
  });

  it('moves smoothly between keys and jumps only at a cut', () => {
    let prev = sampleCamera(path, 0);
    for (let ms = 10; ms <= 5000; ms += 10) {
      const s = sampleCamera(path, ms);
      const step = Math.hypot(s.x - prev.x, s.z - prev.z);
      if (ms === 4000) {
        expect(s.cut).toBe(prev.cut + 1);
        expect(step).toBeGreaterThan(20);
      } else {
        expect(s.cut).toBe(prev.cut);
        expect(step).toBeLessThan(0.25);
      }
      prev = s;
    }
  });

  it('with reduced motion, skips `via` keys, uses `still` ones, and cuts between holds', () => {
    expect(sampleCamera(path, 2500, true)).toMatchObject({ x: 10, z: 0, cut: 1 });
    expect(sampleCamera(path, 3500, true)).toMatchObject({ x: 20, z: 5, cut: 2 });
    expect(sampleCamera(path, 5000, true)).toMatchObject({ x: 0, z: 0, cut: 4 });
    expect(sampleCamera(path, 5000)).toMatchObject({ x: -5, cut: 1 });
  });
});

describe('framing', () => {
  const lead = HANGARS.length - 1;
  const aspects = { desktop: 1280 / 720, phone: 844 / 390 };

  it.each([false, true])(
    'keeps the lead, the sleigh and Santa in frame from the lift-off, then Santa (reduced %s)',
    (reduced) => {
      // The camera pushes in on Santa at the end (ADR 0022), so the lead, 9.5 m ahead, leaves the
      // frame: after 12.5 s, or at the close-up still (14.25 s) with reduced motion.
      const pushIn = reduced ? 14.25 : 12.5;
      for (const t of frames(LIFT_S, CUTSCENE_MS / 1000)) {
        const shot = sampleCamera(TAKEOFF_CAMERA, t * 1000, reduced);
        const p = cutscenePose(t * 1000);
        const nova = p.reindeer[lead]!;
        for (const aspect of Object.values(aspects)) {
          // Feet to the antler tips (about 2 m), and the sleigh with Santa aboard.
          for (const at of [
            ...(t < pushIn ? [nova, { ...nova, y: nova.y + 2.2 }] : []),
            p.sleigh,
            { ...p.santa, y: p.santa.y + 1.8 },
          ]) {
            const q = ndc(shot, at, aspect);
            // 0.8: room for the rig's easing behind the keys.
            expect(Math.abs(q.y), `${t}`).toBeLessThan(0.8);
            expect(Math.abs(q.x), `${t}`).toBeLessThan(0.9);
          }
        }
      }
    },
  );

  it.each([false, true])(
    'ends close on Santa in the sleigh, with only the forest below him (reduced %s)',
    (reduced) => {
      // The last frame; with reduced motion every frame of the close-up still (from 14.25 s), as the
      // team flies on while the camera holds.
      const times = reduced ? frames(14.25, CUTSCENE_MS / 1000) : [CUTSCENE_MS / 1000];
      const trees = pineInstances(treeRing()).filter((t) => !hidesTeam(t.x, t.z, t.sy!));
      const buildings = [
        ...HANGARS.map((h) => ({
          name: h.id,
          centre: h.centre,
          rot: h.rot,
          hw: HANGAR.halfWidth,
          hd: HANGAR.halfLength,
          top: 5,
        })),
        { name: 'cabin', centre: CABIN.centre, rot: 0, hw: 3.8, hd: 3.05, top: 4.5 },
        ...SNOWALL_POLES.map((p) => ({
          name: 'pole',
          centre: p,
          rot: 0,
          hw: 0.2,
          hd: 0.2,
          top: 3,
        })),
      ];
      for (const t of times) {
        const shot = sampleCamera(TAKEOFF_CAMERA, t * 1000, reduced);
        const p = cutscenePose(t * 1000);
        const front = { x: -Math.cos(p.sleigh.rotY), z: Math.sin(p.sleigh.rotY) };
        for (const [name, aspect] of Object.entries(aspects)) {
          const at = `${name} ${t}`;
          // Santa near the centre, filling 15–45 % of the frame's height, feet to hat.
          const chest = ndc(shot, { ...p.santa, y: p.santa.y + SANTA_CHEST }, aspect);
          const centre = reduced ? 0.45 : 0.1;
          expect(Math.abs(chest.x), at).toBeLessThan(centre);
          expect(Math.abs(chest.y), at).toBeLessThan(0.1);
          expect(chest.depth, at).toBeLessThan(8);
          const feet = ndc(shot, p.santa, aspect);
          const hat = ndc(shot, { ...p.santa, y: p.santa.y + 1.8 }, aspect);
          expect(hat.y - feet.y, at).toBeGreaterThan(0.3);
          expect(hat.y - feet.y, at).toBeLessThan(0.9);
          // The whole sleigh, runner curls to backrest.
          for (const k of [-1, 0, 1]) {
            const q = ndc(
              shot,
              {
                x: p.sleigh.x + front.x * 1.6 * k,
                y: p.sleigh.y + 0.5,
                z: p.sleigh.z + front.z * 1.6 * k,
              },
              aspect,
            );
            expect(Math.max(Math.abs(q.x), Math.abs(q.y)), at).toBeLessThan(0.95);
          }
          // Only forest below him: no hangar (to its roof props, 5 m), nor the cabin (its roof
          // overhang, ±3.8 × ±3.05 m, 4.5 m) nor the pole (3 m) anywhere in the frame.
          for (const b of buildings)
            for (const corner of [-1, 1].flatMap((i) =>
              [-1, 1].map((j) => ({ x: i * b.hw, z: j * b.hd })),
            ))
              for (const y of [0, b.top]) {
                const q = ndc(shot, { ...hangarToWorld(b, corner), y }, aspect);
                expect(
                  q.depth > 0 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1,
                  `${at} ${b.name}`,
                ).toBe(false);
              }
          // The forest below: ring trees in the frame, far beneath him.
          const below = trees.filter((tree) => {
            const q = ndc(shot, { x: tree.x, y: tree.sy! / 2, z: tree.z }, aspect);
            return q.depth > chest.depth + 10 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1;
          });
          expect(below.length, at).toBeGreaterThan(10);
        }
      }
    },
  );

  it('shows Santa walking out of his door, then the whole team in harness after the cut', () => {
    for (const t of frames(0.5, 7.8)) {
      const shot = sampleCamera(TAKEOFF_CAMERA, t * 1000);
      const p = cutscenePose(t * 1000);
      const q = ndc(shot, { ...p.santa, y: 1 }, aspects.desktop);
      expect(Math.max(Math.abs(q.x), Math.abs(q.y))).toBeLessThan(0.9);
    }
    const shot = sampleCamera(TAKEOFF_CAMERA, 8500);
    const p = cutscenePose(8500);
    for (const r of [...p.reindeer, p.sleigh]) {
      const q = ndc(shot, { ...r, y: 1 }, aspects.desktop);
      expect(Math.max(Math.abs(q.x), Math.abs(q.y))).toBeLessThan(0.9);
    }
  });

  it('skips the trees that would hide the team in harness or stand in its way up, and few others', () => {
    const trees = pineInstances(treeRing());
    const shown = trees.filter((t) => !hidesTeam(t.x, t.z, t.sy!));
    const skipped = trees.length - shown.length;
    // Since the tree overlapping the sleigh left the ring for good (owner, 2026-12-01), no ring tree
    // stands in front of the team, so the lane may be empty; the check below still holds.
    expect(skipped).toBeLessThan(trees.length * 0.06);
    for (const t of frames(6, CUTSCENE_MS / 1000)) {
      const shot = sampleCamera(TAKEOFF_CAMERA, t * 1000);
      const p = cutscenePose(t * 1000);
      for (const r of [p.sleigh, ...p.reindeer]) {
        const body = ndc(shot, { ...r, y: r.y + 1 }, aspects.desktop);
        for (const tree of shown) {
          // The crown as the camera sees it: from the trunk's foot to the tip, 0.35 × height wide.
          const foot = ndc(shot, { x: tree.x, y: 0, z: tree.z + 1 }, aspects.desktop);
          const tip = ndc(shot, { x: tree.x, y: tree.sy!, z: tree.z }, aspects.desktop);
          const side = ndc(shot, { x: tree.x + tree.sy! * 0.35, y: 0, z: tree.z }, aspects.desktop);
          const over =
            tip.depth > 0 &&
            Math.abs(body.x - foot.x) < Math.abs(side.x - foot.x) &&
            body.y > foot.y &&
            body.y < tip.y;
          // Only a tree nearer the camera than the reindeer hides it.
          if (over && tree.z + 1 > r.z) expect({ t, tree: [tree.x, tree.z] }).toBeNull();
        }
      }
    }
  });

  it("frames Santa's window, then Mary, left of the open chat in the cold open", () => {
    // The chat covers the right 380 px of the screen; 1280 × 720 and 844 × 390.
    for (const [w, h] of [
      [1280, 720],
      [844, 390],
    ] as const) {
      const clear = 1 - (2 * (380 + 24)) / w;
      const window = sampleCamera(COLD_OPEN_LOOK, pathMs(COLD_OPEN_LOOK));
      const santa = ndc(window, { x: CABIN.santa.x, y: 2, z: CABIN.santa.z }, w / h);
      expect(santa.x).toBeLessThan(clear);
      expect(Math.abs(santa.y)).toBeLessThan(0.7);
      const mary = ndc(sampleCamera(COLD_OPEN_LOOK, 1600), { ...START, y: 1 }, w / h);
      expect(mary.x).toBeLessThan(clear);
      expect(Math.abs(mary.x)).toBeLessThan(0.8);
    }
  });
});

describe('play camera at the doors (layout from the reference, ADR 0020)', () => {
  it.each([
    ['16:9', 16 / 9],
    ['844 × 390', 844 / 390],
  ])('frames each door and its turned plaque, the plaque facing the camera, at %s', (_, aspect) => {
    for (const h of HANGARS) {
      // Mary at the door: the camera aims at her, clamped as CameraRig clamps it.
      const k = Math.max(1, Math.hypot(h.door.x / CAMERA_BOUNDS.rx, h.door.z / CAMERA_BOUNDS.rz));
      const shot = { x: h.door.x / k, z: h.door.z / k, zoom: 1, cut: 0 };
      const plaque = { ...hangarToWorld(h, { x: 0, z: PLAQUE_MOUNT.z }), y: 0 };
      for (const at of [
        { ...h.door, y: SNOW_HEIGHT },
        { ...h.door, y: SNOW_HEIGHT + 1.8 },
        { ...plaque, y: SNOW_HEIGHT + PLAQUE_MOUNT.y },
      ]) {
        const q = ndc(shot, at, aspect);
        expect(Math.abs(q.x), h.id).toBeLessThan(0.9);
        expect(Math.abs(q.y), h.id).toBeLessThan(0.9);
      }
      // The board turns with its hangar, then tilts back by 0.75 × PITCH (src/world/Plaques.tsx).
      const tilt = 0.75 * PITCH;
      const facing =
        Math.sin(tilt) * Math.sin(PITCH) + Math.cos(h.rot) * Math.cos(tilt) * Math.cos(PITCH);
      expect(facing, h.id).toBeGreaterThan(0.85);
    }
  });
});

describe('play camera look-ahead (T-062)', () => {
  const run = (lead: { x: number; z: number }, vx: number, vz: number, s: number) => {
    for (let t = 0; t < s; t += 1 / 60) stepLead(lead, vx, vz, 1 / 60);
    return lead;
  };

  it('leads Mary by her velocity, capped, and settles back on her after she stops', () => {
    const lead = run({ x: 0, z: 0 }, 5, 0, 3);
    expect(lead.x).toBeCloseTo(5 * LEAD.seconds, 2);
    expect(lead.z).toBeCloseTo(0, 6);
    expect(Math.hypot(...Object.values(run({ x: 0, z: 0 }, 30, 30, 3)))).toBeLessThanOrEqual(
      LEAD.max + 1e-9,
    );
    // Eases out: still most of the way ahead a moment after the stop, back on her (5 cm) in 3 s.
    const stop = { ...lead };
    expect(run(stop, 0, 0, 0.2).x).toBeGreaterThan(lead.x * 0.6);
    expect(run(stop, 0, 0, 2.8).x).toBeLessThan(0.05);
    // A long frame cannot overshoot.
    expect(stepLead({ x: 0, z: 0 }, 5, 0, 5).x).toBeLessThanOrEqual(5 * LEAD.seconds);
  });

  it.each([
    ['16:9', 16 / 9],
    ['844 × 390', 844 / 390],
  ])('keeps Mary (feet to head) well inside the play frame at %s', (_, aspect) => {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [Math.SQRT1_2, Math.SQRT1_2],
    ] as const) {
      // Mary at the origin; the camera aims `max` ahead of her.
      const shot = { x: dx * LEAD.max, z: dz * LEAD.max, zoom: 1, cut: 0 };
      for (const y of [0, 1.8]) {
        const p = ndc(shot, { x: 0, y, z: 0 }, aspect);
        expect(Math.abs(p.x)).toBeLessThan(0.25);
        expect(Math.abs(p.y)).toBeLessThan(0.4);
      }
    }
  });
});
