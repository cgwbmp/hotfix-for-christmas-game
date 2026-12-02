import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Color, Points, PointsMaterial } from 'three';
import { useStore } from 'zustand';
import { ANIM_FPS, prefersReducedMotion, stepped } from './animClock';
import { PITCH } from './cameraState';
import { cutscenePose, cutsceneStore } from './cutscene';
import { FOOTFALLS, nowMs, worldFx } from './fx';
import { haloTexture } from './Glow';
import { PALETTE } from './palette';
import { qualityStore } from './quality';
import { groundHeight } from './terrain';

const SNOW = 240;
const SPARKS = 90;
/**
 * The sparkles' colour: a light warm gold, so they read as lit against the dusk (ADR 0023; they were
 * the gold token, which is paint, and dull against the dimmer snow). Unlit, not tone-mapped.
 */
const SPARK = '#ffd98a';
/** Snow puffs (T-062): PUFF points round each of Mary's last PUFF_STEPS footfalls, for PUFF_S. */
const PUFF = 4;
const PUFF_STEPS = 3;
const PUFF_S = 0.34;
const ALL = SNOW + SPARKS + PUFF * PUFF_STEPS;
/** Out of sight, below the ground. */
const HIDE = -50;
/**
 * Flakes nearer the camera than this (m) are hidden: closer, a 0.5 m point grows into a large soft
 * disc (the cold open's close-up is 11.5 m away, its push-in closer still).
 */
const NEAR = 10;
/** Snowflakes repeat every TILE metres, drawn in the tile round the camera's target. */
const TILE = 48;

const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};
/** `v` moved by whole tiles to within half a tile of `c`. */
const wrap = (v: number, c: number) => c + ((((v - c) % TILE) + TILE * 1.5) % TILE) - TILE / 2;

/**
 * Gentle snowfall round the camera, puffs of snow at Mary's footfalls (T-062), and the takeoff's
 * gold sparkles (T-060, ADR 0016): one Points draw call. Flakes fall all the time; puffs kick up
 * at the contact keys of her walk (the footstep hook in src/world/Mary.tsx) and go in 0.34 s;
 * sparkles trail from the sleigh and the team as they lift off, drift down and go. All step on the
 * stop-motion clock and never flash. Off with reduced motion and once the soft effects are off
 * (src/world/quality.ts).
 */
export function TakeoffFx() {
  const soft = useStore(qualityStore, (q) => q.softEffects);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  return soft && !reduced ? <Particles /> : null;
}

function Particles() {
  const points = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(ALL * 3), 3));
    const colors = new Float32Array(ALL * 3);
    const snow = new Color(PALETTE.snow);
    const gold = new Color(SPARK);
    const puff = new Color('#ffffff');
    for (let i = 0; i < ALL; i++)
      (i < SNOW ? snow : i < SNOW + SPARKS ? gold : puff).toArray(colors, i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    const p = new Points(
      g,
      new PointsMaterial({
        size: 0.5,
        map: haloTexture(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    p.frustumCulled = false;
    return p;
  }, []);
  const frame = useRef(-1);
  useFrame(({ camera }) => {
    const now = nowMs();
    // Everything steps: positions change only on a new frame of the stop-motion clock.
    const f = Math.floor((now / 1000) * ANIM_FPS);
    if (f === frame.current) return;
    frame.current = f;
    const at = cutsceneStore.getState().startedAt;
    place(
      points,
      stepped(now / 1000),
      at === null ? null : stepped((now - at) / 1000),
      camera.position,
      now,
    );
  });
  return <primitive object={points} />;
}

/**
 * Every particle at stepped time `t` (s), `cut` seconds (stepped) into the takeoff or null outside
 * it, seen from `cam`, `now` the clock (ms) that footfalls are stamped with.
 */
function place(
  points: Points,
  t: number,
  cut: number | null,
  cam: { x: number; y: number; z: number },
  now: number,
) {
  const pos = points.geometry.attributes.position as BufferAttribute;
  // The ground point the camera looks at: the snow's tile is centred there.
  const cx = cam.x;
  const cz = cam.z - cam.y / Math.tan(PITCH);
  for (let i = 0; i < SNOW; i++) {
    const x = wrap(hash(i) * TILE + Math.sin(t + i) * 0.4, cx);
    const y = 18 - ((hash(i + 0.5) * 18 + t * 1.2) % 18);
    const z = wrap(hash(i + 0.25) * TILE, cz);
    const near = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 < NEAR * NEAR;
    pos.setXYZ(i, x, near ? HIDE : y, z);
  }
  for (let k = 0; k < SPARKS; k++) {
    // Shed from 8.6 s on, each lasting 1.5 s, from the sleigh or a reindeer where it was then.
    const born = 8.6 + (k / SPARKS) * 6;
    const age = cut === null ? -1 : cut - born;
    if (age < 0 || age > 1.5) {
      pos.setXYZ(SNOW + k, 0, HIDE, 0);
      continue;
    }
    const p = cutscenePose(born * 1000);
    const from = k % 3 ? p.reindeer[k % p.reindeer.length]! : p.sleigh;
    pos.setXYZ(
      SNOW + k,
      from.x + hash(k) * 1.6 - 0.8,
      groundHeight(from.x, from.z) + from.y + 0.6 - age * 0.8,
      from.z + hash(k + 0.3) * 1.6 - 0.8,
    );
  }
  // Puffs: spreading out and up from each recent footfall, gone after PUFF_S.
  for (let j = 0; j < PUFF_STEPS; j++) {
    const n = worldFx.footfallCount - 1 - j;
    const step = n < 0 ? undefined : worldFx.footfalls[n % FOOTFALLS];
    const age = step ? stepped((now - step.at) / 1000) : -1;
    for (let k = 0; k < PUFF; k++) {
      const i = SNOW + SPARKS + j * PUFF + k;
      if (!step || age < 0 || age > PUFF_S) {
        pos.setXYZ(i, 0, HIDE, 0);
        continue;
      }
      const a = step.facing + (k + 0.5) * (Math.PI / 2);
      const r = 0.12 + age * 1.1;
      const y = groundHeight(step.x, step.z) + 0.1 + age * 0.6;
      pos.setXYZ(i, step.x + Math.sin(a) * r, y, step.z + Math.cos(a) * r);
    }
  }
  pos.needsUpdate = true;
}
