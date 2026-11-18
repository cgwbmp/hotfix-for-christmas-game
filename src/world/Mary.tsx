import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { prefersReducedMotion, stepped } from './animClock';
import { getMoveVector } from './input';
import { markSceneReady } from './sceneReady';
import { advance } from './movement';
import { player, PLAYER_PARAMS } from './player';
import * as S from './shapes';

const M = S.MATERIALS;

/** Moves Mary on a fixed timestep and draws her. Runs before the camera (priority −2). */
export function Mary({ onFirstMove }: { onFirstMove?: () => void }) {
  const root = useRef<Group>(null);
  const pose = useRef<Group>(null);
  const carry = useRef(0);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  useFrame(({ clock }, dt) => {
    markSceneReady();
    const input = getMoveVector();
    const r = advance(player, input, PLAYER_PARAMS, dt, carry.current);
    carry.current = r.carry;
    Object.assign(player, r.state);
    if (!player.hasMoved && Math.hypot(input.x, input.z) > 0.1) {
      player.hasMoved = true;
      onFirstMove?.();
    }
    const g = root.current;
    const p = pose.current;
    if (!g || !p) return;
    // Ground position and facing turn are smooth; the body pose steps (stop-motion).
    g.position.set(player.x, 0, player.z);
    g.rotation.y = player.facing;
    const t = stepped(clock.elapsedTime);
    const speed = Math.hypot(player.vx, player.vz);
    if (reduced) {
      p.position.y = 0;
      p.rotation.z = 0;
    } else if (speed > 0.3) {
      p.position.y = Math.abs(Math.sin(t * 10)) * 0.12;
      p.rotation.z = Math.sin(t * 10) * 0.08;
    } else {
      p.position.y = Math.sin(t * 2) > 0.6 ? 0.03 : 0;
      p.rotation.z = 0;
    }
  }, -2);

  return (
    <group ref={root} name="mary">
      <group ref={pose}>
        <mesh geometry={S.maryBody} material={M.red} castShadow />
        <mesh geometry={S.maryHead} material={M.skin} castShadow />
        <mesh position={[0, 1.72, -0.08]} material={M.silver}>
          <sphereGeometry args={[0.15, 10, 8]} />
        </mesh>
        <mesh geometry={S.maryGlasses} material={M.ink} />
        <mesh position={[0, 0.18, 0]} material={M.ink}>
          <cylinderGeometry args={[0.3, 0.3, 0.36, 10]} />
        </mesh>
      </group>
    </group>
  );
}
