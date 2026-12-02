import { useFrame } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial, PlaneGeometry, type Group, type Mesh } from 'three';
import { useStore } from 'zustand';
import { stepped } from './animClock';
import { ModelBoundary } from './CharacterModel';
import { useAsset } from './assets';
import { gameStore } from '../game/gameStore';
import { cutscenePose, cutsceneStore, flightShadow } from './cutscene';
import { nowMs } from './fx';
import { haloTexture } from './Glow';
import { SLEIGH } from './layout';
import { PALETTE } from './palette';
import { qualityStore } from './quality';
import { SNOW_HEIGHT } from './terrain';
import * as S from './shapes';

const M = S.MATERIALS;

/**
 * The sleigh (T-055): parked by the start, it lifts off in the takeoff cutscene (T-030). Only the
 * model suspends, so the sleigh keeps its place and its flight while the GLB loads; the grey box
 * stands in until then, or if it fails. The model is long in x like the grey box, so it fits the
 * same collider; its front (the runner curls) points along −x, towards the harness slots, and the
 * backrest is at +x, behind Santa when he boards facing −x. (The grey box's raised board is at −x,
 * so this is the grey box turned round; ADR 0011.)
 */
export function Sleigh() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    const at = cutsceneStore.getState().startedAt;
    if (!g) return;
    // Once the story has ended it has flown off with Santa and the team (behind the final card).
    g.visible = gameStore.getState().flow !== 'ended';
    if (at === null) {
      g.position.set(SLEIGH.centre.x, 0, SLEIGH.centre.z);
      g.rotation.y = SLEIGH.rot;
      return;
    }
    // In the takeoff it turns with its flight (ADR 0022).
    const p = cutscenePose(stepped((nowMs() - at) / 1000) * 1000).sleigh;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rotY;
  });
  const soft = useStore(qualityStore, (q) => q.softEffects);
  return (
    <>
      {soft && <FlightShadow />}
      <group
        ref={ref}
        position={[SLEIGH.centre.x, 0, SLEIGH.centre.z]}
        rotation={[0, SLEIGH.rot, 0]}
      >
        <ModelBoundary fallback={<GreyBoxSleigh />}>
          <Suspense fallback={<GreyBoxSleigh />}>
            <SleighModel />
          </Suspense>
        </ModelBoundary>
      </group>
    </>
  );
}

const shadowGeometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/**
 * The sleigh's soft drop shadow far below it in the takeoff (owner, 2026-12-01, ADR 0022): a dark,
 * blurred disc (the glow's soft round texture) on the ground, or on the crowns over the tree ring,
 * where the sun throws it, growing and fading as the sleigh climbs (`flightShadow`). A depth cue
 * for the close-up in the sky: one draw call, two triangles, on the stepped clock; gone with the
 * soft effects.
 */
function FlightShadow() {
  const ref = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: PALETTE.ink,
        map: haloTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    [],
  );
  useFrame(() => {
    const mesh = ref.current;
    const at = cutsceneStore.getState().startedAt;
    if (!mesh) return;
    const s =
      at === null ? null : flightShadow(cutscenePose(stepped((nowMs() - at) / 1000) * 1000).sleigh);
    mesh.visible = s !== null && s.opacity > 0.01;
    if (!s || !mesh.visible) return;
    // Just above the ground or the crowns (the forest group stands on the snow, SNOW_HEIGHT up).
    mesh.position.set(s.x, s.y - SNOW_HEIGHT + 0.04, s.z);
    mesh.scale.setScalar(s.size);
    (mesh.material as MeshBasicMaterial).opacity = s.opacity;
  });
  return <mesh ref={ref} geometry={shadowGeometry} material={material} visible={false} />;
}

function SleighModel() {
  const { scene } = useAsset('sleigh');
  useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }, [scene]);
  return <primitive object={scene} />;
}

/** Grey-box sleigh (T-010), shown while the model loads or if it cannot. */
function GreyBoxSleigh() {
  return (
    <>
      <mesh position={[0, 0.75, 0]} material={M.red} castShadow>
        <boxGeometry args={[SLEIGH.halfWidth * 2, 0.7, SLEIGH.halfDepth * 2]} />
      </mesh>
      <mesh position={[-0.9, 1.35, 0]} material={M.red} castShadow>
        <boxGeometry args={[0.3, 0.9, SLEIGH.halfDepth * 2]} />
      </mesh>
      {[-0.8, 0.8].map((z) => (
        <mesh key={z} position={[0.2, 0.15, z]} material={M.gold} castShadow>
          <boxGeometry args={[SLEIGH.halfWidth * 2 + 0.8, 0.1, 0.12]} />
        </mesh>
      ))}
    </>
  );
}
