import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Group,
  type Object3D,
} from 'three';
import { prefersReducedMotion, stepped } from './animClock';
import { ModelBoundary } from './CharacterModel';
import { useAsset } from './assets';
import { Instanced, type InstanceTransform } from './Instanced';
import { SNOWALL_POLES } from './layout';
import { bakedMeshes, type BakedMesh } from './modelParts';
import { PALETTE } from './palette';
import { player } from './player';
import { SNOWALL_POLE_MODEL } from './setPieces';
import { groundHeight } from './terrain';
import * as S from './shapes';
import { facingToward, stepWatchYaw } from './watchCamera';

const M = S.MATERIALS;

/**
 * Snowall's smiling face on a screen (no body: only screens on poles and over hangar doors). The
 * face is drawn the grey-box size (64 × 48) in the middle of a `width` × `height` screen.
 */
function smileyTexture(width = 64, height = 48): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = PALETTE.screen;
    g.fillRect(0, 0, width, height);
    g.translate((width - 64) / 2, (height - 48) / 2);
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

/**
 * Snowall's free-standing pole (T-055). The screens above the hangar doors were removed by the owner
 * on 2026-11-29; Snowall now shows only on the pole and in the chat.
 */
export function Snowall() {
  return (
    <>
      <ModelBoundary fallback={<GreyBoxPoles />}>
        <Suspense fallback={<GreyBoxPoles />}>
          <Poles />
        </Suspense>
      </ModelBoundary>
    </>
  );
}

/** Pixel size of the pole's face: the screen's 1.9 × 0.82 m aspect, the grey-box face in the middle. */
const POLE_FACE = { width: 112, height: 48 };

/**
 * Splits the pole's parts into the body and the camera on top (`SNOWALL_POLE_MODEL.camera`): the
 * one part whose centre lies above the panel. The camera's geometry is moved so its pivot, the
 * centre of its base, sits at the origin. No such part (an older GLB): all body, no camera.
 */
function splitCamera(parts: BakedMesh[]): { body: BakedMesh[]; camera: BakedMesh | null } {
  const { above, pivot } = SNOWALL_POLE_MODEL.camera;
  const high = parts.filter((p) => {
    p.geometry.computeBoundingBox();
    const b = p.geometry.boundingBox!;
    return (b.min.y + b.max.y) / 2 > above;
  });
  if (high.length !== 1) return { body: parts, camera: null };
  const camera = high[0]!;
  camera.geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
  return { body: parts.filter((p) => p !== camera), camera };
}

/**
 * The shipped pole (screen panel and camera). The body is instanced, one draw call for every pole;
 * its recessed screen is blank in the model, and Snowall's face is drawn on it in code, on both
 * sides. The camera on top is a mesh of its own per pole, turning to watch Mary (2026-11-29).
 */
function Poles() {
  const { scene } = useAsset('snowall-pole');
  const { body, camera } = useMemo(() => splitCamera(bakedMeshes(scene as Object3D)), [scene]);
  useEffect(
    () => () => [...body, ...(camera ? [camera] : [])].forEach((p) => p.geometry.dispose()),
    [body, camera],
  );
  const poles = useMemo(
    () => SNOWALL_POLES.map((p) => ({ x: p.x, y: groundHeight(p.x, p.z), z: p.z })),
    [],
  );
  const { screen } = SNOWALL_POLE_MODEL;
  const faces = useMemo<InstanceTransform[]>(
    () =>
      SNOWALL_POLES.flatMap((p) => {
        const y = groundHeight(p.x, p.z) + screen.centre[1];
        return [
          { x: p.x, y, z: p.z + screen.centre[2] },
          { x: p.x, y, z: p.z - screen.centre[2], rotY: Math.PI },
        ];
      }),
    [screen],
  );
  const face = useMemo(
    () => ({
      geometry: new PlaneGeometry(screen.size[0], screen.size[1]),
      material: new MeshBasicMaterial({ map: smileyTexture(POLE_FACE.width, POLE_FACE.height) }),
    }),
    [screen],
  );
  return (
    <>
      {body.map((p, i) => (
        <Instanced key={i} geometry={p.geometry} material={p.material} items={poles} />
      ))}
      {camera && poles.map((p, i) => <WatchCamera key={i} part={camera} x={p.x} y={p.y} z={p.z} />)}
      <Instanced
        geometry={face.geometry}
        material={face.material}
        items={faces}
        castShadow={false}
      />
    </>
  );
}

/**
 * The pole's camera, turning about its own vertical to keep its lens on Mary, in the cutscenes too
 * (she stands in the clearing through them). The turn steps on the 12 FPS clock at a limited rate
 * (src/world/watchCamera.ts); with reduced motion it snaps onto her, stepped, once she is well off
 * its aim. It starts already facing her.
 */
function WatchCamera({ part, x, y, z }: { part: BakedMesh; x: number; y: number; z: number }) {
  const { pivot } = SNOWALL_POLE_MODEL.camera;
  const at = useMemo(() => ({ x: x + pivot[0], z: z + pivot[2] }), [x, z, pivot]);
  const ref = useRef<Group>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const last = useRef<{ t: number; yaw: number } | null>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    const t = stepped(clock.elapsedTime);
    if (!g || last.current?.t === t) return;
    const target = facingToward(at, player);
    const prev = last.current;
    const yaw =
      target === null
        ? (prev?.yaw ?? 0)
        : prev === null
          ? target
          : stepWatchYaw(prev.yaw, target, t - prev.t, reduced);
    last.current = { t, yaw };
    g.rotation.y = yaw;
  });
  return (
    <group ref={ref} position={[at.x, y + pivot[1], at.z]}>
      <mesh geometry={part.geometry} material={part.material} castShadow />
    </group>
  );
}

/** Grey-box poles with tilted screens (T-010), shown while the model loads or if it cannot. */
function GreyBoxPoles() {
  const material = useMemo(() => new MeshBasicMaterial({ map: smileyTexture() }), []);
  const screens = useMemo<InstanceTransform[]>(
    () =>
      SNOWALL_POLES.map((p) => ({
        x: p.x,
        y: groundHeight(p.x, p.z) + 2.6,
        z: p.z + 0.1,
        rotX: -0.35,
      })),
    [],
  );
  const poles = useMemo(
    () =>
      SNOWALL_POLES.map((p) => ({
        x: p.x,
        y: groundHeight(p.x, p.z),
        z: p.z,
        sx: 0.4,
        sz: 0.4,
        sy: 2.2,
      })),
    [],
  );
  return (
    <>
      <Instanced geometry={screenGeometry} material={material} items={screens} castShadow={false} />
      <Instanced geometry={S.treeTrunk} material={M.silver} items={poles} />
    </>
  );
}
