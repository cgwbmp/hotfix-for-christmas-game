import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { useGame } from '../game/useGame';
import type { StationId } from '../game/stations';
import { prefersReducedMotion, stepped } from './animClock';
import { PITCH } from './cameraState';
import { nowMs, worldDisplay, worldFx } from './fx';
import { CABIN, HANGAR, HANGARS } from './layout';
import { plaqueState } from './plaqueRules';
import * as S from './shapes';

const M = S.MATERIALS;
/** Held poses of the flip (T-029): edge-on, then the new face. Stepped, never smooth. */
const FLIP_POSES = [0, Math.PI / 2.4, Math.PI / 2, Math.PI / 2.4, 0];
const POSE_MS = 1000 / 10;

function Plaque({ id, x, z }: { id: StationId; x: number; z: number }) {
  const state = useGame((s) => plaqueState(id, s.progress.solved));
  const board = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  // The icon swaps at the middle of the flip; until then the old icon stays.
  const shown = useRef(state);

  useFrame(({ clock }) => {
    const g = board.current;
    if (!g) return;
    const t = stepped(clock.elapsedTime);
    g.rotation.z = reduced ? 0 : Math.sin(t * 2 + x) * 0.06;

    let flip = 0;
    const flipAt = worldFx.plaqueFlipAt.get(id);
    if (flipAt !== undefined && !reduced) {
      const pose = Math.floor((nowMs() - flipAt) / POSE_MS);
      if (pose >= 0 && pose < FLIP_POSES.length) flip = FLIP_POSES[pose] ?? 0;
      // Until the flip reaches edge-on, the plaque still shows "!".
      shown.current = pose >= 2 ? state : 'todo';
    } else {
      shown.current = state;
    }
    g.rotation.y = flip;

    let scale = 1;
    const appearAt = worldFx.plaqueAppearAt.get(id);
    if (appearAt !== undefined && !reduced) {
      const pose = Math.floor((nowMs() - appearAt) / POSE_MS);
      scale = [0.2, 0.6, 1.15, 1][Math.max(0, Math.min(3, pose))] ?? 1;
    }
    g.scale.setScalar(scale);
    const check = g.getObjectByName('check');
    const bang = g.getObjectByName('bang');
    worldDisplay.plaque.set(id, shown.current);
    if (check) check.visible = shown.current === 'done';
    if (bang) bang.visible = shown.current === 'todo';
  });

  if (state === 'hidden') return null;
  return (
    <group position={[x, HANGAR.halfWidth + 2.9, z + 1.2]} rotation={[-PITCH * 0.75, 0, 0]}>
      <mesh geometry={S.plaquePost} material={M.wood} />
      <group ref={board} name={`plaque-${id}`}>
        <mesh geometry={S.plaqueBoard} material={M.cream} castShadow />
        <mesh name="bang" geometry={S.iconExclamation} material={M.red} />
        <mesh name="check" geometry={S.iconCheck} material={M.evergreen} visible={false} />
      </group>
    </group>
  );
}

/** "!" over Santa's office door once the fix waits for review (T-030). */
function CabinMarker() {
  const show = useGame((s) => s.flow === 'approveFix');
  const board = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (board.current) board.current.rotation.z = Math.sin(stepped(clock.elapsedTime) * 2) * 0.06;
  });
  if (!show) return null;
  return (
    <group
      position={[CABIN.door.x, CABIN.height + 2.6, CABIN.centre.z + CABIN.halfDepth + 0.6]}
      rotation={[-PITCH * 0.75, 0, 0]}
    >
      <mesh geometry={S.plaquePost} material={M.wood} />
      <group ref={board} name="cabin-marker">
        <mesh geometry={S.plaqueBoard} material={M.cream} castShadow />
        <mesh geometry={S.iconExclamation} material={M.red} />
      </group>
    </group>
  );
}

export function Plaques() {
  return (
    <>
      {HANGARS.map((h) => (
        <Plaque key={h.id} id={h.id} x={h.centre.x} z={h.centre.z} />
      ))}
      <CabinMarker />
    </>
  );
}
