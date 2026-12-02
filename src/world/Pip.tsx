import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { FlowState } from '../game/flow';
import { gameStore } from '../game/gameStore';
import { prefersReducedMotion } from './animClock';
import { CharacterModel } from './CharacterModel';
import { PIP } from './layout';
import type { Pose } from './poses/pose';
import { PIP_REST, pipState } from './poses/pip';
import { groundHeight } from './terrain';
import * as S from './shapes';

const M = S.MATERIALS;

/** Navigation is fixed: Pip stops pacing and jumps for joy. */
const CELEBRATING: ReadonlySet<FlowState> = new Set([
  'finaleChat',
  'approveFix',
  'ending',
  'ended',
]);

/** Pip paces nervously outside the office, fretting at each end. Steps, like every character pose. */
export function Pip() {
  const ref = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const pose = useRef<Pose>(PIP_REST);
  useFrame(({ clock }) => {
    const s = pipState(clock.elapsedTime, CELEBRATING.has(gameStore.getState().flow), reduced);
    const g = ref.current;
    if (g) {
      g.position.set(s.x, groundHeight(s.x, s.z), s.z);
      g.rotation.y = s.facing;
    }
    pose.current = s.pose;
  });
  return (
    <group ref={ref} position={[PIP.from.x, groundHeight(PIP.from.x, PIP.from.z), PIP.from.z]}>
      <CharacterModel id="pip" pose={pose} fallback={<PipPlaceholder />} />
    </group>
  );
}

/** Grey-box Pip, shown while his model loads (or if it cannot). */
function PipPlaceholder() {
  return (
    <group>
      <mesh geometry={S.pipBody} material={M.pip} castShadow />
      <mesh geometry={S.pipHat} material={M.pip} castShadow />
    </group>
  );
}
