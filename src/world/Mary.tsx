import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { playSfx } from '../audio/sfx';
import { gameStore } from '../game/gameStore';
import { ANIM_FPS, prefersReducedMotion } from './animClock';
import { CharacterModel } from './CharacterModel';
import { COLD_OPEN_CLOSE, COLD_OPEN_LOOK, REACT_WAIT_MS } from './cameraPath';
import { cameraStore } from './cameraState';
import { addFootfall, nowMs, worldFx } from './fx';
import { getMoveVector } from './input';
import { advance } from './movement';
import { player, PLAYER_PARAMS } from './player';
import { MARY_CALM, MARY_START, maryPose, stepMary } from './poses/mary';
import type { Pose } from './poses/pose';
import * as S from './shapes';
import { groundHeight } from './terrain';

const M = S.MATERIALS;

/** Stepped frames replayed at most after a stall, so a long pause cannot fast-forward the walk. */
const MAX_CATCH_UP = 4;

/** Moves Mary on a fixed timestep and draws her. Runs before the camera (priority −2). */
export function Mary({ onFirstMove }: { onFirstMove?: () => void }) {
  const root = useRef<Group>(null);
  const carry = useRef(0);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const anim = useRef(MARY_START);
  const pose = useRef<Pose>(MARY_CALM);
  // `buzz`: the buzz already reacted to. Null, not the current one: the chat can buzz before she mounts.
  const lastTick = useRef<{ frame: number; x: number; z: number; buzz: number | null }>({
    frame: -1,
    x: player.x,
    z: player.z,
    buzz: null,
  });
  /** Her model is on screen, not the grey box (a first visit may still be loading it). */
  const shown = useRef(false);

  useFrame(({ clock }, dt) => {
    const input = getMoveVector();
    const r = advance(player, input, PLAYER_PARAMS, dt, carry.current);
    carry.current = r.carry;
    Object.assign(player, r.state);
    if (!player.hasMoved && Math.hypot(input.x, input.z) > 0.1) {
      player.hasMoved = true;
      onFirstMove?.();
    }
    const g = root.current;
    if (!g) return;
    // Ground position, height on the snow and facing turn are smooth; the body pose steps
    // (stop-motion).
    g.position.set(player.x, groundHeight(player.x, player.z), player.z);
    g.rotation.y = player.facing;
    const frame = Math.floor(clock.elapsedTime * ANIM_FPS);
    const last = lastTick.current;
    if (frame === last.frame) return;
    const distance = Math.hypot(player.x - last.x, player.z - last.z);
    const speed = Math.hypot(player.vx, player.vz);
    const phoneOpen = gameStore.getState().session.phoneOpen;
    const n = last.frame < 0 ? 1 : Math.min(frame - last.frame, MAX_CATCH_UP);
    shown.current ||= !!g.getObjectByProperty('isSkinnedMesh', true);
    // The cold open's buzz (T-060): she reacts once her model shows (3 s at most), and the camera
    // starts its look across to Santa with her.
    const at = worldFx.buzzAt;
    const buzz = at !== null && at !== last.buzz && (shown.current || nowMs() - at > REACT_WAIT_MS);
    if (buzz && cameraStore.getState().shot?.path === COLD_OPEN_CLOSE)
      cameraStore.setState({ shot: { path: COLD_OPEN_LOOK, at: nowMs() } });
    const was = anim.current;
    for (let i = 0; i < n; i++) {
      const before = anim.current;
      anim.current = stepMary(before, {
        distance: distance / n,
        speed,
        phoneOpen,
        buzz: buzz && i === 0,
      });
      // Each contact key (0 and 2) she lands on leaves a footprint and kicks up a puff of snow
      // (T-062), also on catch-up steps after a slow frame, where she was then.
      const { mode, walk } = anim.current;
      if (
        mode === 'walk' &&
        walk.key % 2 === 0 &&
        (before.mode !== 'walk' || before.walk.key !== walk.key)
      ) {
        const k = (i + 1) / n;
        const x = last.x + (player.x - last.x) * k;
        const z = last.z + (player.z - last.z) * k;
        addFootfall(x, z, player.facing, walk.key ? 1 : 0, nowMs());
      }
    }
    // A footstep on each contact key (0 and 2) she lands on, once per stepped frame.
    const { mode, walk } = anim.current;
    if (mode === 'walk' && walk.key % 2 === 0 && (was.mode !== 'walk' || was.walk.key !== walk.key))
      playSfx(walk.key ? 'foot1' : 'foot0', { variation: 0.3 });
    lastTick.current = { frame, x: player.x, z: player.z, buzz: buzz ? at : last.buzz };
    pose.current = maryPose(anim.current, reduced);
  }, -2);

  return (
    <group ref={root} name="mary">
      <CharacterModel id="mary" pose={pose} fallback={<MaryPlaceholder />} />
    </group>
  );
}

/** Grey-box Mary, shown while her model loads (or if it cannot). */
function MaryPlaceholder() {
  return (
    <group>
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
  );
}
