import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Group } from 'three';
import { prefersReducedMotion, stepped } from './animClock';
import { cutscenePose, cutsceneStore } from './cutscene';
import { nowMs } from './fx';
import { Instanced, type InstanceTransform } from './Instanced';
import {
  CABIN,
  HANGAR,
  HANGARS,
  PATHS,
  PATH_WIDTH,
  PIP,
  SLEIGH,
  SNOWALL_POLES,
  treeRing,
} from './layout';
import { PALETTE } from './palette';
import { RoofProp } from './RoofProp';
import * as S from './shapes';

const M = S.MATERIALS;

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={M.snow}>
      <planeGeometry args={[160, 140]} />
    </mesh>
  );
}

const pathMaterial = S.standard(PALETTE.cream, { roughness: 1 });
const unitPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const unitDisc = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function Paths() {
  const { segments, joints } = useMemo(() => {
    const segments: InstanceTransform[] = [];
    const joints: InstanceTransform[] = [];
    for (const line of PATHS) {
      line.forEach((p, i) => {
        joints.push({
          x: p.x,
          y: 0.012,
          z: p.z,
          sx: PATH_WIDTH,
          sz: PATH_WIDTH,
          rotY: Math.PI / 4,
        });
        const q = line[i + 1];
        if (!q) return;
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        segments.push({
          x: (p.x + q.x) / 2,
          y: 0.01,
          z: (p.z + q.z) / 2,
          rotY: Math.atan2(q.x - p.x, q.z - p.z),
          sx: PATH_WIDTH,
          sz: len,
        });
      });
    }
    return { segments, joints };
  }, []);
  return (
    <>
      <Instanced
        geometry={unitPlane}
        material={pathMaterial}
        items={segments}
        castShadow={false}
        receiveShadow
      />
      <Instanced
        geometry={unitDisc}
        material={pathMaterial}
        items={joints}
        castShadow={false}
        receiveShadow
      />
    </>
  );
}

function Trees() {
  const items = useMemo(
    () => treeRing().map((t) => ({ x: t.x, z: t.z, sx: t.scale, sy: t.scale, sz: t.scale })),
    [],
  );
  return (
    <>
      <Instanced geometry={S.treeFoliage} material={M.evergreen} items={items} />
      <Instanced geometry={S.treeTrunk} material={M.woodDark} items={items} castShadow={false} />
    </>
  );
}

function Hangars() {
  const items = useMemo(() => HANGARS.map((h) => ({ x: h.centre.x, z: h.centre.z })), []);
  return (
    <>
      <Instanced geometry={S.hangarShell} material={M.red} items={items} receiveShadow />
      <Instanced geometry={S.hangarArch} material={M.cream} items={items} castShadow={false} />
      <Instanced geometry={S.hangarDoor} material={M.redDark} items={items} castShadow={false} />
      <Instanced geometry={S.hangarBands} material={M.gold} items={items} castShadow={false} />
      {HANGARS.map((h) => (
        <group key={h.id} position={[h.centre.x, 0, h.centre.z]}>
          <RoofProp id={h.id} />
        </group>
      ))}
    </>
  );
}

function Cabin() {
  const { centre, halfWidth: hw, halfDepth: hd, height } = CABIN;
  return (
    <group position={[centre.x, 0, centre.z]}>
      <mesh position={[0, height / 2, 0]} material={M.wood} castShadow receiveShadow>
        <boxGeometry args={[hw * 2, height, hd * 2]} />
      </mesh>
      <mesh
        position={[0, height + 0.9, 0]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[1, 1, 1.25]}
        material={M.snow}
        castShadow
      >
        <cylinderGeometry args={[1.6, 1.6, hw * 2 + 0.6, 3]} />
      </mesh>
      <mesh position={[1.6, height + 1.4, -0.6]} material={M.red} castShadow>
        <boxGeometry args={[0.6, 1.2, 0.6]} />
      </mesh>
      <mesh position={[0, 0.9, hd + 0.03]} material={M.doorGreen}>
        <boxGeometry args={[1.1, 1.8, 0.06]} />
      </mesh>
      {[-1.8, 1.8].map((x) => (
        <mesh key={x} position={[x, 1.6, hd + 0.03]} material={M.windowLit}>
          <boxGeometry args={[1.0, 0.8, 0.06]} />
        </mesh>
      ))}
    </group>
  );
}

function Sleigh() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    const at = cutsceneStore.getState().startedAt;
    if (!g) return;
    if (at === null) {
      g.position.set(SLEIGH.centre.x, 0, SLEIGH.centre.z);
      return;
    }
    const p = cutscenePose(stepped((nowMs() - at) / 1000) * 1000).sleigh;
    g.position.set(p.x, p.y, p.z);
  });
  return (
    <group ref={ref} position={[SLEIGH.centre.x, 0, SLEIGH.centre.z]} rotation={[0, SLEIGH.rot, 0]}>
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
    </group>
  );
}

/** Snowall's smiling screens: no body, only screens on poles and over hangar doors. */
function smileyTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 48;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = PALETTE.screen;
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = PALETTE.screenGlow;
    g.fillRect(18, 14, 6, 8);
    g.fillRect(40, 14, 6, 8);
    g.lineWidth = 4;
    g.strokeStyle = PALETTE.screenGlow;
    g.beginPath();
    g.arc(32, 24, 14, 0.2 * Math.PI, 0.8 * Math.PI);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const screenGeometry = new PlaneGeometry(1.2, 0.9);
const poleGeometry = S.treeTrunk;

function SnowallScreens() {
  const material = useMemo(() => new MeshBasicMaterial({ map: smileyTexture() }), []);
  const screens = useMemo<InstanceTransform[]>(
    () => [
      ...SNOWALL_POLES.map((p) => ({ x: p.x, y: 2.6, z: p.z + 0.1, rotX: -0.35 })),
      ...HANGARS.map((h) => ({
        x: h.centre.x,
        y: HANGAR.halfWidth - 0.15,
        z: h.centre.z + HANGAR.halfLength + 0.1,
        rotX: -0.3,
        sx: 0.6,
        sy: 0.6,
      })),
    ],
    [],
  );
  const poles = useMemo(
    () => SNOWALL_POLES.map((p) => ({ x: p.x, z: p.z, sx: 0.4, sz: 0.4, sy: 2.2 })),
    [],
  );
  return (
    <>
      <Instanced geometry={screenGeometry} material={material} items={screens} castShadow={false} />
      <Instanced geometry={poleGeometry} material={M.silver} items={poles} />
    </>
  );
}

/** Santa, locked in, visible at the office window, waving on the stepped clock. */
function Santa() {
  const arm = useRef<Group>(null);
  const root = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  useFrame(({ clock }) => {
    const at = cutsceneStore.getState().startedAt;
    const g = root.current;
    if (g && at !== null) {
      // Out of the cabin and onto the sleigh (T-030).
      const p = cutscenePose(stepped((nowMs() - at) / 1000) * 1000).santa;
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = p.rotY;
    } else if (g) {
      g.position.set(CABIN.santa.x, 0.2, CABIN.santa.z);
      g.rotation.y = 0;
    }
    if (!arm.current || reduced) return;
    const t = stepped(clock.elapsedTime);
    arm.current.rotation.z = 2.4 + Math.sin(t * 6) * 0.45;
  });
  return (
    <group ref={root} position={[CABIN.santa.x, 0.2, CABIN.santa.z]}>
      <mesh geometry={S.santaBody} material={M.red} castShadow />
      <mesh geometry={S.santaBeard} material={M.snow} />
      <group ref={arm} position={[0.5, 1.35, 0.1]}>
        <mesh geometry={S.santaArm} material={M.red} />
      </group>
    </group>
  );
}

/** Pip paces nervously outside the office. Steps, like every character pose. */
function Pip() {
  const ref = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = reduced ? 0 : stepped(clock.elapsedTime, 8);
    const phase = (Math.sin(t * 1.2) + 1) / 2;
    g.position.x = PIP.from.x + (PIP.to.x - PIP.from.x) * phase;
    g.position.z = PIP.from.z + (PIP.to.z - PIP.from.z) * phase;
    g.rotation.y = Math.cos(t * 1.2) > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.position.y = reduced ? 0 : Math.abs(Math.sin(t * 9)) * 0.06;
  });
  return (
    <group ref={ref}>
      <mesh geometry={S.pipBody} material={M.pip} castShadow />
      <mesh geometry={S.pipHat} material={M.pip} castShadow />
    </group>
  );
}

export function Forest() {
  return (
    <>
      <Ground />
      <Paths />
      <Trees />
      <Hangars />
      <Cabin />
      <Sleigh />
      <SnowallScreens />
      <Santa />
      <Pip />
    </>
  );
}
