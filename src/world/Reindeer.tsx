import { useFrame } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DataTexture,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  type InstancedMesh,
  type Object3D,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { revealStore } from '../game/finale';
import { gameStore } from '../game/gameStore';
import type { StationId } from '../game/stationIds';
import { ANIM_FPS, prefersReducedMotion, stepped } from './animClock';
import { useAsset } from './assets';
import { PITCH } from './cameraState';
import { ModelBoundary } from './CharacterModel';
import { createPoser, type Poser } from './characterRig';
import { nowMs, worldDisplay, worldFx } from './fx';
import { cutscenePose, cutsceneStore, poseGround, reindeerWalked } from './cutscene';
import { haloTexture } from './Glow';
import { NOVA_LAMP } from './halos';
import { composeInstance, SHADOW_ONLY_LAYER, type InstanceTransform } from './Instanced';
import { HANGARS, REINDEER_FACING } from './layout';
import { qualityStore } from './quality';
import {
  REINDEER_IDLE,
  REINDEER_JOINTS,
  TROT_START,
  reindeerPose,
  stepTrot,
  type ReindeerJoint,
  type TrotState,
} from './poses/reindeer';
import * as S from './shapes';
import { groundHeight } from './terrain';

const M = S.MATERIALS;
/** The grey box's solve hop (Nova, and the herd's fallback): heights per pose, 10 FPS. */
const HOP_POSES = [0, 0.35, 0.6, 0.35, 0, 0.25, 0];
const HOP_POSE_MS = 1000 / 10;
const NOVA_INDEX = HANGARS.findIndex((h) => h.id === 'navigation');
/**
 * Every reindeer shares one model (T-054, ADR 0010). Nova too since the owner's choice of
 * 2026-11-20 (T-008 still open): with a head torch on top of her head (owner, 2026-11-29; it was a
 * lamp on her forehead) and the privacy blur, both fixed to her head (`novaHead`). Her gold star tips were removed by the owner on 2026-11-29. The grey box stands in for the whole herd.
 */
const HERD = HANGARS.map((_, i) => i);
/** Her blur's tilt towards the play camera. */
const BLUR_TILT = -PITCH * 0.6;

/**
 * The code-drawn gold harness ring (S.harness, sized for the grey box) refitted round the model's
 * chest: centred on its cross-section at z 0.21 m (y 0.46–1.10 m, half-width 0.31 m). At the
 * model's 2.0 m size (owner, 2026-11-19) the ring keeps its grey-box scale.
 */
const MODEL_HARNESS = new Matrix4()
  .makeTranslation(0, 0.78, 0.21)
  .multiply(new Matrix4().makeTranslation(0, -0.85, -0.15));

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

interface Placement {
  base: Required<Pick<InstanceTransform, 'x' | 'y' | 'z' | 'rotY'>>;
  happy: boolean;
}

interface FrameInput {
  /** Stepped scene time, seconds. */
  t: number;
  solved: readonly StationId[];
  cut: ReturnType<typeof cutscenePose> | null;
  /** Whole frames of the stepped clock since the cutscene started, or null outside it. */
  cutFrame: number | null;
  reduced: boolean;
}

function frameInput(elapsed: number, reduced: boolean): FrameInput {
  const shot = cutsceneStore.getState().startedAt;
  const cutFrame = shot === null ? null : Math.floor(((nowMs() - shot) / 1000) * ANIM_FPS);
  return {
    t: stepped(elapsed),
    solved: gameStore.getState().progress.solved,
    cut: cutFrame === null ? null : cutscenePose(cutMs(cutFrame)),
    cutFrame,
    reduced,
  };
}

function cutMs(frame: number): number {
  return (frame / ANIM_FPS) * 1000;
}

/**
 * Where reindeer `i` stands this frame: by its hangar or in the cutscene. `greyBoxHop` bounces the
 * grey box on a solve; the shipped model hops through its pose keys instead, and bobs only while
 * it idles (`bob`), so the bob never lifts a hop or trot key off the snow.
 */
function place(
  i: number,
  { t, solved, cut, reduced }: FrameInput,
  greyBoxHop: boolean,
  bob = true,
): Placement {
  const h = HANGARS[i]!;
  const happy = solved.includes(h.id);
  let y = 0;
  const hopAt = worldFx.hopAt.get(h.id);
  if (greyBoxHop && hopAt !== undefined && !reduced) {
    const pose = Math.floor((nowMs() - hopAt) / HOP_POSE_MS);
    if (pose >= 0 && pose < HOP_POSES.length) y = HOP_POSES[pose] ?? 0;
  }
  // Happy: a bouncy idle. Locked: stiff.
  const idle = reduced || !bob ? 0 : happy ? Math.abs(Math.sin(t * 4 + i)) * 0.05 : 0;
  const c = cut?.reindeer[i];
  // On the ground where it stands or trots: up on the snow, down on a path (ADR 0020).
  const base = c
    ? { x: c.x, y: poseGround(c.x, c.z, c.y) + c.y + y + idle, z: c.z, rotY: c.rotY }
    : {
        x: h.reindeer.x,
        y: groundHeight(h.reindeer.x, h.reindeer.z) + y + idle,
        z: h.reindeer.z,
        rotY: h.rot + REINDEER_FACING,
      };
  return { base, happy };
}

const harnessMatrix = new Matrix4();
const OFF = new Matrix4().makeScale(0, 0, 0);

interface HerdMember {
  i: number;
  root: Object3D;
  poser: Poser<ReindeerJoint>;
  /** Its trot to the sleigh in the cutscene, advanced by the metres it walks. */
  trot: TrotState;
  /** Nova's torch glow: dropped with the soft effects, like the other halos. */
  glow?: Object3D;
}

/**
 * Places and poses each shipped reindeer: it hops on its solve and trots to the sleigh in the
 * cutscene. Its harness ring shows until its station is solved.
 */
function poseHerd(herd: readonly HerdMember[], harness: InstancedMesh | null, input: FrameInput) {
  const { cutFrame } = input;
  herd.forEach((member, k) => {
    const { i, root, poser, glow } = member;
    if (glow) glow.visible = qualityStore.getState().softEffects;
    const id = HANGARS[i]!.id;
    member.trot =
      cutFrame === null
        ? TROT_START
        : stepTrot(member.trot, cutFrame, reindeerWalked(i, cutMs(cutFrame)));
    const hopAt = worldFx.hopAt.get(id);
    const pose = reindeerPose({
      now: input.t,
      happy: input.solved.includes(id),
      reduced: input.reduced,
      index: i,
      hopMs: hopAt === undefined ? null : nowMs() - hopAt,
      trotKey: member.trot.moving ? member.trot.phase.key : null,
    });
    const idling = REINDEER_IDLE.keys.some((key) => key.pose === pose);
    const { base, happy } = place(i, input, false, idling);
    root.position.set(base.x, base.y, base.z);
    root.rotation.y = base.rotY;
    poser.apply(pose);
    harness?.setMatrixAt(
      k,
      happy ? OFF : harnessMatrix.multiplyMatrices(composeInstance(base), MODEL_HARNESS),
    );
  });
  if (harness) harness.instanceMatrix.needsUpdate = true;
}

export function Reindeer() {
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const blurMaterial = useMemo(
    () => new MeshBasicMaterial({ map: blurTexture(), transparent: true }),
    [],
  );
  const blurGeometry = useMemo(() => new PlaneGeometry(0.62, 0.5), []);
  // Once the story has ended the herd has flown off: the forest behind the final card is without it.
  const herdGroup = useRef<Group>(null);
  useFrame(() => {
    if (herdGroup.current) herdGroup.current.visible = gameStore.getState().flow !== 'ended';
  });
  const novaGroup = useRef<Group>(null);

  useFrame(({ clock }) => {
    const input = frameInput(clock.elapsedTime, reduced);
    const revealedAt = revealStore.getState().revealedAt;
    fadeBlur(blurMaterial, revealedAt, input.solved.includes('navigation'));
    HANGARS.forEach((h) => {
      worldDisplay.reindeer.set(h.id, input.solved.includes(h.id) ? 'happy' : 'locked');
    });
    const g = novaGroup.current;
    if (g) {
      const { base } = place(NOVA_INDEX, input, true);
      g.position.set(base.x, base.y, base.z);
      g.rotation.y = base.rotY;
    }
  });

  // The grey box (loading, or a failed load): Nova's blur rides on its head.
  const greyHerd = (
    <>
      <GreyBoxReindeer indices={HERD} reduced={reduced} />
      <group ref={novaGroup}>
        <mesh
          geometry={blurGeometry}
          material={blurMaterial}
          position={[0, 1.5, 0.86]}
          renderOrder={2}
          rotation={[BLUR_TILT, 0, 0]}
        />
      </group>
    </>
  );
  return (
    <group ref={herdGroup}>
      <ModelBoundary fallback={greyHerd}>
        <Suspense fallback={greyHerd}>
          <ReindeerHerd reduced={reduced} blur={blurMaterial} />
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

/** The blur fades out over 1.5 s from the reveal; after a reload it is gone once she is solved. */
function fadeBlur(m: MeshBasicMaterial, revealedAt: number | null, solved: boolean) {
  m.opacity = revealedAt === null ? 1 : Math.max(0, 1 - (nowMs() - revealedAt) / 1500);
  m.visible = revealedAt === null ? !solved : m.opacity > 0;
}

/** Nova's head torch (owner, 2026-11-29): a flashlight on top of her head, shining forward. */
const TORCH = {
  /** On the crown, between the antler bases: the head's top is y 1.707 at z 0.52..0.60 (GLB). */
  at: [0, 1.77, 0.58] as const,
  /** Nose down a little, towards the snow ahead of her. */
  tilt: 0.2,
  length: 0.2,
};

/**
 * Nova's head pieces for the shipped model, placed in its root space at the bind pose (measured on
 * the GLB) and then fixed to its Head part, so they follow every pose: a torch on top of her head
 * with a glowing lens and a soft glow round it (no beam cone: owner, 2026-12-01), and the blur over
 * her face. Returns the glow, which drops with the soft effects like the other halos.
 */
function novaHead(root: Object3D, blurMaterial: MeshBasicMaterial): Object3D {
  const g = new Group();
  const torch = new Group();
  torch.position.set(...TORCH.at);
  torch.rotation.x = TORCH.tilt;
  const body = new Mesh(
    new CylinderGeometry(0.055, 0.065, TORCH.length, 14).rotateX(Math.PI / 2),
    S.MATERIALS.silver,
  );
  const mount = new Mesh(new BoxGeometry(0.09, 0.05, 0.12), S.MATERIALS.ink);
  mount.position.set(0, -0.06, -0.02);
  const lensMaterial = new MeshBasicMaterial({ color: NOVA_LAMP.lamp, toneMapped: false });
  const lens = new Mesh(new CircleGeometry(0.05, 16), lensMaterial);
  lens.position.z = TORCH.length / 2 + 0.002;
  const light = new Group();
  light.position.z = lens.position.z;
  const glow = new Sprite(
    new SpriteMaterial({
      map: haloTexture(),
      color: NOVA_LAMP.glow,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glow.scale.setScalar(NOVA_LAMP.width);
  light.add(glow);
  torch.add(body, mount, lens, light);
  const blur = new Mesh(new PlaneGeometry(0.62, 0.5), blurMaterial);
  blur.position.set(0, 1.48, 0.93);
  blur.rotation.x = BLUR_TILT;
  blur.renderOrder = 2;
  g.add(torch, blur);
  root.updateMatrixWorld(true);
  root.getObjectByName('Head')?.attach(g);
  return light;
}

/**
 * Grey-box reindeer (T-010), instanced: the herd while its model loads or if it fails. On
 * SHADOW_ONLY_LAYER it is Nova's shadow stand-in (drawn only into the shadow map).
 */
function GreyBoxReindeer({
  indices,
  reduced,
  layer = 0,
}: {
  indices: readonly number[];
  reduced: boolean;
  layer?: number;
}) {
  const body = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);
  const harness = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const input = frameInput(clock.elapsedTime, reduced);
    indices.forEach((i, k) => {
      const { base, happy } = place(i, input, true);
      // Locked: head down. Happy: head up, nodding.
      const headTilt = happy ? (reduced ? 0 : Math.sin(input.t * 3 + i) * 0.12) : 0.25;
      body.current?.setMatrixAt(k, composeInstance(base));
      head.current?.setMatrixAt(k, composeInstance({ ...base, rotX: headTilt * 0.4 }));
      const s = happy ? 0.0001 : 1;
      harness.current?.setMatrixAt(k, composeInstance({ ...base, sx: s, sy: s, sz: s }));
    });
    for (const m of [body.current, head.current, harness.current]) {
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  });
  const n = indices.length;
  return (
    <>
      <instancedMesh
        ref={body}
        args={[S.reindeerBody, M.reindeer, n]}
        castShadow
        frustumCulled={false}
        layers={layer}
      />
      <instancedMesh
        ref={head}
        args={[S.reindeerHead, M.reindeer, n]}
        castShadow
        frustumCulled={false}
        layers={layer}
      />
      <instancedMesh
        ref={harness}
        args={[S.harness, M.gold, n]}
        frustumCulled={false}
        layers={layer}
      />
    </>
  );
}

/**
 * The shipped reindeer (T-054), one skinned clone per hangar: clones share the geometry, material
 * and texture, so the herd costs one draw call per reindeer and no extra memory for the mesh. Poses
 * come from src/world/poses/reindeer.ts on the stepped clock. Only this suspends while the GLB loads.
 */
function ReindeerHerd({ reduced, blur }: { reduced: boolean; blur: MeshBasicMaterial }) {
  const { scene } = useAsset('reindeer');
  const herd = useMemo(
    (): HerdMember[] =>
      HERD.map((i) => {
        const root: Object3D = cloneSkinned(scene);
        // Before any pose: the head pieces are placed at the bind pose.
        const glow = i === NOVA_INDEX ? novaHead(root, blur) : undefined;
        return {
          i,
          root,
          poser: createPoser(root, REINDEER_JOINTS, 'Body'),
          trot: TROT_START,
          glow,
        };
      }),
    [scene, blur],
  );
  const harness = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    for (const { i, root } of herd) {
      root.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        // Nova's shadow comes from her grey box (budget: docs/budgets.md, ADR 0016).
        mesh.castShadow = i !== NOVA_INDEX;
        // Poses move parts outside the bind-pose bounds.
        mesh.frustumCulled = false;
      });
    }
    // Before the first frame draws, so the bind pose never shows.
    poseHerd(herd, harness.current, frameInput(0, reduced));
  }, [herd, reduced]);
  useFrame(({ clock }) => poseHerd(herd, harness.current, frameInput(clock.elapsedTime, reduced)));

  return (
    <>
      {herd.map(({ i, root }) => (
        <primitive key={i} object={root} />
      ))}
      <GreyBoxReindeer indices={[NOVA_INDEX]} reduced={reduced} layer={SHADOW_ONLY_LAYER} />
      <instancedMesh ref={harness} args={[S.harness, M.gold, HERD.length]} frustumCulled={false} />
    </>
  );
}
