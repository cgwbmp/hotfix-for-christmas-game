import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, Plane, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { gameStore } from '../game/gameStore';
import { prefersReducedMotion, stepped } from './animClock';
import { CharacterModel } from './CharacterModel';
import { cutscenePose, cutsceneStore, poseGround } from './cutscene';
import { nowMs } from './fx';
import { CABIN } from './layout';
import { CABIN_MODEL } from './setPieces';
import { PALETTE } from './palette';
import type { Pose } from './poses/pose';
import { SANTA_REST, santaPose } from './poses/santa';
import { SNOW_HEIGHT } from './terrain';
import * as S from './shapes';

const M = S.MATERIALS;

/**
 * Inside his office he stands on a step in the window's reveal (owner, T-057: "we add santa inside
 * later and light"), so his face, hat and waving arm clear the sill seen from the play camera.
 */
const INSIDE_LIFT = 0.3;
/** Inside, he stands on the cabin's floor, on the raised snow (ADR 0020). */
const INSIDE_Y = SNOW_HEIGHT + INSIDE_LIFT;
/**
 * Inside, everything of him below the window sill is cut away: the log wall hides it anyway, and
 * standing this far forward his belly would push out through the logs under the window. Outside
 * (the cutscene) the plane drops far below him, so nothing is cut and no shader changes.
 */
const SILL_Y = SNOW_HEIGHT + CABIN_MODEL.sills[0].y;
const sillClip = new Plane(new Vector3(0, 1, 0), 0);
/** The room's lamplight on him: his own texture, glowing warm (no real light, ADR 0011). */
const LAMPLIGHT = { color: new Color(PALETTE.lamp), intensity: 0.4 };

/**
 * Santa, locked in, at his office window: idles, waves and knocks; only knocks in the cold open and
 * while the fix waits for review. In the takeoff cutscene he steps out of the door and walks to the sleigh (T-030).
 * Inside, the warm room lights him and he casts no shadow (the cabin's own shadow covers him).
 */
export function Santa() {
  const root = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const pose = useRef<Pose>(SANTA_REST);
  useFrame(({ clock }) => {
    const at = cutsceneStore.getState().startedAt;
    const cutsceneMs = at === null ? null : stepped((nowMs() - at) / 1000) * 1000;
    const g = root.current;
    // Once the story has ended he has flown off: the forest behind the final card is without him.
    if (g) g.visible = gameStore.getState().flow !== 'ended';
    if (g && cutsceneMs !== null) {
      const p = cutscenePose(cutsceneMs).santa;
      // Outside he walks on the ground: over the paths and up onto the snow; aboard, he rides.
      g.position.set(p.x, p.y + poseGround(p.x, p.z, p.y), p.z);
      g.rotation.y = p.rotY;
    } else if (g) {
      g.position.set(CABIN.santa.x, INSIDE_Y, CABIN.santa.z);
      g.rotation.y = 0;
    }
    if (g) lightIndoors(g, cutsceneMs === null);
    const flow = gameStore.getState().flow;
    pose.current = santaPose({
      now: clock.elapsedTime,
      cutsceneMs,
      // Knocking reads from across the clearing in the cold open (T-060) and the finale.
      urgent: flow === 'coldOpen' || flow === 'finaleChat' || flow === 'approveFix',
      reduced,
    });
  });
  return (
    <group ref={root} position={[CABIN.santa.x, INSIDE_Y, CABIN.santa.z]}>
      <CharacterModel id="santa" pose={pose} fallback={<SantaPlaceholder />} />
    </group>
  );
}

/**
 * Lamplit, shadowless and cut at the sill inside; plain daylight outside. The emissive map and the
 * clipping plane are set once, so switching only changes an intensity and the plane's height (no
 * shader recompile).
 */
function lightIndoors(root: Group, inside: boolean) {
  sillClip.constant = inside ? -SILL_Y : 1000;
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = !inside;
    const m = mesh.material as MeshStandardMaterial;
    if (!m.isMeshStandardMaterial || !m.map) return;
    if (m.emissiveMap !== m.map) {
      m.emissiveMap = m.map;
      m.emissive.copy(LAMPLIGHT.color);
      m.clippingPlanes = [sillClip];
      m.needsUpdate = true;
    }
    m.emissiveIntensity = inside ? LAMPLIGHT.intensity : 0;
  });
}

/** Grey-box Santa, shown while his model loads (or if it cannot). */
function SantaPlaceholder() {
  return (
    <group position={[0, 0.2, 0]}>
      <mesh geometry={S.santaBody} material={M.red} castShadow />
      <mesh geometry={S.santaBeard} material={M.snow} />
      <group position={[0.5, 1.35, 0.1]} rotation={[0, 0, 2.4]}>
        <mesh geometry={S.santaArm} material={M.red} />
      </group>
    </group>
  );
}
