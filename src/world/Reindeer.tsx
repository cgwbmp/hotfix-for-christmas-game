import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  DataTexture,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  SRGBColorSpace,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { useStore } from 'zustand';
import { revealStore } from '../game/finale';
import { gameStore } from '../game/gameStore';
import { useGame } from '../game/useGame';
import { prefersReducedMotion, stepped } from './animClock';
import { PITCH } from './cameraState';
import { nowMs, worldDisplay, worldFx } from './fx';
import { cutscenePose, cutsceneStore } from './cutscene';
import { composeInstance } from './Instanced';
import { HANGARS } from './layout';
import * as S from './shapes';

const M = S.MATERIALS;
const HOP_POSES = [0, 0.35, 0.6, 0.35, 0, 0.25, 0];
const HOP_POSE_MS = 1000 / 10;
const NOVA = HANGARS.find((h) => h.id === 'navigation')!;
/** Reindeer turn slightly towards the path, so they read as standing guard by the door. */
const FACING = -0.5;

/** Pixel "privacy blur" over Nova's face until navigation is solved (T-008). */
function blurTexture(): DataTexture {
  const n = 6;
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const v = 110 + ((i * 53) % 7) * 18;
    data.set([v, v * 0.75, v * 0.55, 255], i * 4);
  }
  const t = new DataTexture(data, n, n);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function Reindeer() {
  const body = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);
  const harness = useRef<InstancedMesh>(null);
  const novaSolved = useGame((s) => s.progress.solved.includes('navigation'));
  // Keep the blur mounted while it dissolves after the reveal.
  const revealing = useStore(revealStore, (s) => s.revealedAt !== null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const blurMaterial = useMemo(
    () => new MeshBasicMaterial({ map: blurTexture(), transparent: true }),
    [],
  );
  const blurGeometry = useMemo(() => new PlaneGeometry(0.62, 0.5), []);
  const novaGroup = useRef<Group>(null);
  const blur = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const solved = gameStore.getState().progress.solved;
    const t = stepped(clock.elapsedTime);
    const shot = cutsceneStore.getState().startedAt;
    const cut = shot === null ? null : cutscenePose(stepped((nowMs() - shot) / 1000) * 1000);
    const revealedAt = revealStore.getState().revealedAt;
    const blurFade = revealedAt === null ? 1 : 1 - (nowMs() - revealedAt) / 1500;
    const b = blur.current;
    if (b) {
      const mat = b.material as MeshBasicMaterial;
      mat.opacity = Math.max(0, Math.min(1, blurFade));
      b.visible = mat.opacity > 0;
    }
    HANGARS.forEach((h, i) => {
      const happy = solved.includes(h.id);
      worldDisplay.reindeer.set(h.id, happy ? 'happy' : 'locked');
      let y = 0;
      const hopAt = worldFx.hopAt.get(h.id);
      if (hopAt !== undefined && !reduced) {
        const pose = Math.floor((nowMs() - hopAt) / HOP_POSE_MS);
        if (pose >= 0 && pose < HOP_POSES.length) y = HOP_POSES[pose] ?? 0;
      }
      // Locked: stiff, head down, rare twitch. Happy: head up, bouncy idle.
      const idle = reduced ? 0 : happy ? Math.abs(Math.sin(t * 4 + i)) * 0.05 : 0;
      const headTilt = happy ? (reduced ? 0 : Math.sin(t * 3 + i) * 0.12) : 0.25;
      const c = cut?.reindeer[i];
      const base = c
        ? { x: c.x, y: c.y + y + idle, z: c.z, rotY: c.rotY }
        : { x: h.reindeer.x, y: y + idle, z: h.reindeer.z, rotY: FACING };
      body.current?.setMatrixAt(i, composeInstance(base));
      head.current?.setMatrixAt(i, composeInstance({ ...base, rotX: headTilt * 0.4 }));
      const k = happy ? 0.0001 : 1;
      harness.current?.setMatrixAt(i, composeInstance({ ...base, sx: k, sy: k, sz: k }));
      if (h.id === 'navigation' && novaGroup.current) {
        novaGroup.current.position.set(base.x, base.y, base.z);
        novaGroup.current.rotation.y = base.rotY;
      }
    });
    for (const m of [body.current, head.current, harness.current]) {
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  });

  const n = HANGARS.length;
  return (
    <>
      <instancedMesh
        ref={body}
        args={[S.reindeerBody, M.reindeer, n]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={head}
        args={[S.reindeerHead, M.reindeer, n]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh ref={harness} args={[S.harness, M.gold, n]} frustumCulled={false} />
      <group
        ref={novaGroup}
        position={[NOVA.reindeer.x, 0, NOVA.reindeer.z]}
        rotation={[0, FACING, 0]}
      >
        <mesh geometry={S.starTips} material={M.gold} />
        {(!novaSolved || revealing) && (
          <mesh
            ref={blur}
            name="privacy-blur"
            geometry={blurGeometry}
            material={blurMaterial}
            position={[0, 1.5, 0.86]}
            renderOrder={2}
            rotation={[-PITCH * 0.6, 0, 0]}
          />
        )}
      </group>
    </>
  );
}
