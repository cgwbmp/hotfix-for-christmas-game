import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';
import {
  CanvasTexture,
  DoubleSide,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Mesh,
  type Object3D,
} from 'three';
import type { AssetId } from '../game/assets.manifest';
import type { StationId } from '../game/stations';
import { prefersReducedMotion, stepped } from './animClock';
import { ModelBoundary } from './CharacterModel';
import { useAsset } from './assets';
import {
  drapeOverRoof,
  enginePipes,
  filterHatch,
  beaconShadow,
  domePlinth,
  propellerShadow,
  stealthCloth,
} from './hangarProps';
import { Instanced, SHADOW_ONLY_LAYER, type InstanceTransform } from './Instanced';
import { HANGAR, HANGARS } from './layout';
import { bakedMeshes } from './modelParts';
import { RoofProp } from './RoofProp';
import {
  DOME_PLINTH,
  HANGAR_SHELL_MODEL,
  HATCH_PLACEMENT,
  PROP_PLACEMENTS,
  SCROLL_DRAPE,
  type PropPlacement,
} from './setPieces';
import * as S from './shapes';

const M = S.MATERIALS;

/**
 * The nine hangars (T-056, ADR 0012): the shared shell model, instanced, and each hangar's system
 * prop (a Meshy model or built in code). While the shell loads, or if it fails, the whole grey-box
 * set stands in (shell and props), so props never float over a grey box of another size. Each
 * model prop then has its own grey-box stand-in, lifted onto the model's roof.
 */
export function Hangars() {
  return (
    <ModelBoundary fallback={<GreyBoxHangars />}>
      <Suspense fallback={<GreyBoxHangars />}>
        <ShellModels />
        {HANGARS.map((h) => (
          <group key={h.id} position={[h.centre.x, 0, h.centre.z]} rotation-y={h.rot}>
            <HangarProp id={h.id} />
          </group>
        ))}
      </Suspense>
    </ModelBoundary>
  );
}

/** How far the model's ridge stands above the grey box's (a half-cylinder of radius halfWidth). */
const ROOF_LIFT = HANGAR_SHELL_MODEL.profile[0][1] - HANGAR.halfWidth;

/**
 * The shell, one draw call for all nine. Its 8k triangles would cost as much again in the shadow
 * pass, so it casts no shadow itself: the grey-box half-cylinder, fitted inside it, casts it
 * instead, drawn only into the shadow map (budgets: docs/budgets.md, ADR 0012).
 */
function ShellModels() {
  const { scene } = useAsset('hangar-shell');
  const parts = useMemo(() => bakedMeshes(scene as Object3D), [scene]);
  const items = useMemo(
    () => HANGARS.map((h) => ({ x: h.centre.x, z: h.centre.z, rotY: h.rot })),
    [],
  );
  const shadows = useMemo<InstanceTransform[]>(() => {
    const [footX] = HANGAR_SHELL_MODEL.profile.at(-1)!;
    const ridge = HANGAR_SHELL_MODEL.profile[0][1];
    const inset = 0.04;
    return HANGARS.map((h) => ({
      x: h.centre.x,
      z: h.centre.z,
      rotY: h.rot,
      sx: (footX - inset) / HANGAR.halfWidth,
      sy: (ridge - inset) / HANGAR.halfWidth,
      sz: (HANGAR.halfLength - inset) / HANGAR.halfLength,
    }));
  }, []);
  return (
    <>
      {parts.map((p, i) => (
        <Instanced
          key={i}
          geometry={p.geometry}
          material={p.material}
          items={items}
          castShadow={false}
          receiveShadow
        />
      ))}
      <Instanced
        geometry={S.hangarShell}
        material={M.red}
        items={shadows}
        layer={SHADOW_ONLY_LAYER}
      />
    </>
  );
}

function HangarProp({ id }: { id: StationId }) {
  switch (id) {
    case 'engine':
      return <CodeProp kind="pipes" />;
    case 'stealth':
      return <StealthCloth />;
    case 'gift-list':
      return (
        <Loaded fallback={<RoofProp id={id} roofLift={ROOF_LIFT} />}>
          <Scroll />
        </Loaded>
      );
    case 'filter':
      return (
        <>
          <CodeProp kind="hatch" />
          <Loaded fallback={<RoofProp id={id} groundOnly />}>
            <PropModel asset="prop-filter" places={PROP_PLACEMENTS.filter} />
          </Loaded>
        </>
      );
    case 'route':
      return (
        <Loaded fallback={<RoofProp id={id} />}>
          <PropModel asset="prop-route" places={PROP_PLACEMENTS.route} />
        </Loaded>
      );
    case 'stabilizers':
      return (
        <Loaded fallback={<RoofProp id={id} roofLift={ROOF_LIFT} />}>
          {/* Two propellers are 8.3k triangles: their shadow comes from a stand-in. */}
          <PropModel
            asset="prop-stabilizers"
            places={PROP_PLACEMENTS.stabilizers}
            castShadow={false}
          />
          <Instanced
            geometry={propellerShadowGeometry}
            material={M.silver}
            items={PROP_PLACEMENTS.stabilizers}
            layer={SHADOW_ONLY_LAYER}
          />
        </Loaded>
      );
    case 'navigation':
      return (
        <Loaded fallback={<RoofProp id={id} roofLift={ROOF_LIFT} />}>
          {/* The 4.4k-triangle tower casts its shadow from a stand-in. */}
          <PropModel
            asset="prop-navigation"
            places={PROP_PLACEMENTS.navigation}
            castShadow={false}
          />
          <Instanced
            geometry={beaconShadowGeometry}
            material={M.red}
            items={PROP_PLACEMENTS.navigation}
            layer={SHADOW_ONLY_LAYER}
          />
        </Loaded>
      );
    case 'weather':
      return (
        <Loaded fallback={<RoofProp id={id} roofLift={ROOF_LIFT} />}>
          {/* The drum belongs to the dome: it shows only with it. */}
          <CodeProp kind="plinth" />
          {/* Glass on a thin lip: its shadow is not worth its 3.9k triangles. */}
          <PropModel
            asset="prop-weather"
            places={PROP_PLACEMENTS.weather}
            castShadow={false}
            glassRim
          />
        </Loaded>
      );
    case 'comms':
      return (
        <Loaded fallback={<RoofProp id={id} roofLift={ROOF_LIFT} />}>
          <PropModel asset="prop-comms" places={PROP_PLACEMENTS.comms} />
        </Loaded>
      );
  }
}

/** A model that suspends while it loads; `fallback` shows meanwhile, or if it fails. */
function Loaded({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <ModelBoundary fallback={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ModelBoundary>
  );
}

/**
 * A shipped prop at each of `places`. It receives shadows, and casts them unless `castShadow` is
 * false: every caster is drawn again into the shadow map (budgets: docs/budgets.md).
 */
function PropModel({
  asset,
  places,
  castShadow = true,
  glassRim = false,
}: {
  asset: AssetId;
  places: readonly PropPlacement[];
  castShadow?: boolean;
  /** Gives its see-through (alpha-blended) materials a glass rim (`addGlassRim`). */
  glassRim?: boolean;
}) {
  const { scene } = useAsset(asset);
  const copies = useMemo(() => places.map(() => scene.clone()), [scene, places]);
  useLayoutEffect(() => {
    for (const copy of copies) {
      copy.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        const material = mesh.material as MeshStandardMaterial;
        if (glassRim && material.transparent) addGlassRim(material);
      });
    }
  }, [copies, castShadow, glassRim]);
  return (
    <>
      {copies.map((copy, i) => {
        const p = places[i]!;
        return (
          <primitive key={i} object={copy} position={[p.x, p.y, p.z]} rotation-y={p.rotY ?? 0} />
        );
      })}
    </>
  );
}

/**
 * Glass seen from above reads by its rim and its glint: where the surface turns away from the eye
 * it grows more opaque and cooler, its middle stays clear (a Fresnel-like falloff), and a small
 * highlight sits up and to the left, towards the sun. So the weather dome reads as a glass dome
 * and not a flat disc. A small edit of the standard shader; no extra render pass.
 */
function addGlassRim(material: MeshStandardMaterial) {
  if (material.userData.glassRim) return;
  material.userData.glassRim = true;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float glassRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.5);
      float glassGlint = pow(max(dot(normal, normalize(vec3(-0.45, 0.6, 0.65))), 0.0), 24.0);
      outgoingLight = mix(outgoingLight, vec3(0.42, 0.52, 0.6), glassRim * 0.8) + vec3(glassGlint);
      diffuseColor.a = max(mix(diffuseColor.a, 0.95, glassRim), glassGlint);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'glass-rim';
  material.needsUpdate = true;
}

/** The gift-list scroll, laid over the roof's curve (src/world/hangarProps.ts). */
function Scroll() {
  const { scene } = useAsset('prop-gift-list');
  const parts = useMemo(
    () =>
      bakedMeshes(scene as Object3D).map((p) => ({
        ...p,
        geometry: drapeOverRoof(
          p.geometry.scale(SCROLL_DRAPE.scale, SCROLL_DRAPE.scale, SCROLL_DRAPE.scale),
          {
            startArc: SCROLL_DRAPE.startArc,
            flatten: (x) => SCROLL_DRAPE.scale * SCROLL_DRAPE.flatten(x / SCROLL_DRAPE.scale),
          },
        ),
      })),
    [scene],
  );
  useEffect(() => () => parts.forEach((p) => p.geometry.dispose()), [parts]);
  return (
    <group position-z={SCROLL_DRAPE.z}>
      {parts.map((p, i) => (
        // Flat on the roof: its own shadow would not show, so it casts none.
        <mesh key={i} geometry={p.geometry} material={p.material} receiveShadow />
      ))}
    </group>
  );
}

/** Built in code, so nothing to load: one mesh with vertex colours each. */
const codeProps = {
  pipes: { geometry: enginePipes(), at: { x: 0, y: 0, z: 0 } },
  hatch: { geometry: filterHatch(), at: HATCH_PLACEMENT },
  plinth: {
    geometry: domePlinth(DOME_PLINTH.radius, DOME_PLINTH.depth),
    at: PROP_PLACEMENTS.weather[0],
  },
};
const clayVertexColours = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

function CodeProp({ kind }: { kind: keyof typeof codeProps }) {
  const { geometry, at } = codeProps[kind];
  return (
    <mesh
      geometry={geometry}
      material={clayVertexColours}
      position={[at.x, at.y, at.z]}
      castShadow
      receiveShadow
    />
  );
}

/**
 * A speckle tiled `repeat` times over the cloth: `spots` dots up to `radius` texels, each `amp` off
 * the `base` grey (a faint texture for the cloth, or bright glints on black for its shimmer).
 * Deterministic, so every load looks the same.
 */
function speckleTexture(
  spots: number,
  amp: number,
  base: number,
  repeat: number,
  radius = 2.4,
): CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const v = Math.round(base * 255);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(0, 0, size, size);
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < spots; i++) {
      const l = Math.round(Math.min(255, Math.max(0, v + (rand() - 0.5) * 2 * amp * 255)));
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.beginPath();
      g.arc(rand() * size, rand() * size, radius * (0.35 + 0.65 * rand()), 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const clothGeometry = stealthCloth();
const propellerShadowGeometry = propellerShadow();
const beaconShadowGeometry = beaconShadow();

/**
 * The stealth cloak: a silver sheet with a faint sage cast, a satin sheen and a fine speckle, and
 * many small glints that drift slowly across it on the stop-motion clock (SPEC "What steps"), so the
 * cloth sparkles without flashing. With reduced motion the glints hold still. T-057 moved it from
 * grey-green towards the reference's silver and doubled the glints (owner, ADR 0012).
 */
function StealthCloth() {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#bcc6c2',
        map: speckleTexture(1400, 0.14, 0.92, 4),
        emissive: '#f4fbff',
        emissiveMap: speckleTexture(220, 1, 0, 2, 2.6),
        emissiveIntensity: 0.6,
        roughness: 0.34,
        metalness: 0.35,
        side: DoubleSide,
      }),
    [],
  );
  useEffect(
    () => () => {
      material.map?.dispose();
      material.emissiveMap?.dispose();
      material.dispose();
    },
    [material],
  );
  const reduced = useMemo(() => prefersReducedMotion(), []);
  useFrame(({ clock }) => {
    if (reduced || !material.emissiveMap) return;
    const t = stepped(clock.elapsedTime);
    material.emissiveMap.offset.set(t * 0.06, t * -0.035);
  });
  // Laid on the roof: it casts no shadow worth its triangles.
  return <mesh geometry={clothGeometry} material={material} receiveShadow />;
}

/** Grey-box hangars (T-010): shell, arch, door, bands and props. */
function GreyBoxHangars() {
  const items = useMemo(
    () => HANGARS.map((h) => ({ x: h.centre.x, z: h.centre.z, rotY: h.rot })),
    [],
  );
  return (
    <>
      <Instanced geometry={S.hangarShell} material={M.red} items={items} receiveShadow />
      <Instanced geometry={S.hangarArch} material={M.cream} items={items} castShadow={false} />
      <Instanced geometry={S.hangarDoor} material={M.redDark} items={items} castShadow={false} />
      <Instanced geometry={S.hangarBands} material={M.gold} items={items} castShadow={false} />
      {HANGARS.map((h) => (
        <group key={h.id} position={[h.centre.x, 0, h.centre.z]} rotation-y={h.rot}>
          <RoofProp id={h.id} />
        </group>
      ))}
    </>
  );
}
