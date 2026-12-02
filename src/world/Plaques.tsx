import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { MeshStandardMaterial, type Group } from 'three';
import { useGame } from '../game/useGame';
import { prefersReducedMotion, stepped } from './animClock';
import { PITCH } from './cameraState';
import { nowMs, worldDisplay, worldFx } from './fx';
import { plaqueSign } from './hangarProps';
import { CABIN, HANGARS, type HangarLayout } from './layout';
import { plaqueState } from './plaqueRules';
import { PLAQUE_MOUNT } from './setPieces';

/**
 * The clay sign (T-056): "!" on its front, the check on its back; one mesh. The flip
 * (T-029) turns it half round in held poses: edge-on, then the check face. Stepped, never smooth.
 */
const sign = plaqueSign({ post: false });
const signOnPost = plaqueSign({ post: true });
const signMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
/** Held poses at 10 FPS: edge-on at the third, then a small overshoot past the check (T-062). */
const FLIP_POSES = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI * 1.1, Math.PI];
const POSE_MS = 1000 / 10;
/** The flip first shows the check full on (the overshoot pose): the hangar's glow comes on. */
export const FLIP_LANDS_MS = 4 * POSE_MS;

function Plaque({ hangar }: { hangar: HangarLayout }) {
  const { id, centre } = hangar;
  const state = useGame((s) => plaqueState(id, s.progress.solved));
  const board = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  // The icon swaps at the middle of the flip; until then the old icon stays.
  const shown = useRef(state);

  useFrame(({ clock }) => {
    const g = board.current;
    if (!g) return;
    const t = stepped(clock.elapsedTime);
    g.rotation.z = reduced ? 0 : Math.sin(t * 2 + centre.x) * 0.06;

    // The face shown when no flip plays: the check is on the back, half a turn round.
    const rest = () => (shown.current === 'done' ? Math.PI : 0);
    let flip: number;
    const flipAt = worldFx.plaqueFlipAt.get(id);
    if (flipAt !== undefined && !reduced) {
      const pose = Math.floor((nowMs() - flipAt) / POSE_MS);
      // Until the flip reaches edge-on, the plaque still shows "!".
      shown.current = pose >= 2 ? state : 'todo';
      flip = pose >= 0 && pose < FLIP_POSES.length ? FLIP_POSES[pose]! : rest();
    } else {
      shown.current = state;
      flip = rest();
    }
    g.rotation.y = flip;

    let scale = 1;
    const appearAt = worldFx.plaqueAppearAt.get(id);
    if (appearAt !== undefined && !reduced) {
      const pose = Math.floor((nowMs() - appearAt) / POSE_MS);
      scale = [0.2, 0.6, 1.15, 1][Math.max(0, Math.min(3, pose))] ?? 1;
    }
    g.scale.setScalar(scale);
    worldDisplay.plaque.set(id, shown.current);
  });

  if (state === 'hidden') return null;
  // Turned with its hangar, then tilted back towards the play camera in the hangar's own frame.
  return (
    <group position={[centre.x, 0, centre.z]} rotation-y={hangar.rot}>
      <group
        position={[0, PLAQUE_MOUNT.y, PLAQUE_MOUNT.z]}
        rotation={[-PITCH * 0.75, 0, 0]}
        scale={PLAQUE_MOUNT.scale}
      >
        <group ref={board} name={`plaque-${id}`}>
          {/* Resting on the arch, its shadow would hardly show: it casts none (triangle budget). */}
          <mesh geometry={sign} material={signMaterial} />
        </group>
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
      <group ref={board} name="cabin-marker">
        <mesh geometry={signOnPost} material={signMaterial} castShadow />
      </group>
    </group>
  );
}

export function Plaques() {
  return (
    <>
      {HANGARS.map((h) => (
        <Plaque key={h.id} hangar={h} />
      ))}
      <CabinMarker />
    </>
  );
}
