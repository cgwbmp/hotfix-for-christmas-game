import { Suspense, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useT } from '../i18n/useT';
import { FONT_STACK, loadFont } from '../ui/fonts';
import { ModelBoundary } from './CharacterModel';
import { useAsset } from './assets';
import { CABIN } from './layout';
import { PALETTE } from './palette';
import { CABIN_MODEL } from './setPieces';
import * as S from './shapes';

const M = S.MATERIALS;

/**
 * Santa's office (T-055): the shipped cabin with its window openings cut by `pnpm assets`, a
 * warm-lit room behind them, and the "Santa's Office" sign drawn from i18n. Santa stands inside at
 * the left window (T-057, src/world/Santa.tsx); the windows' glow halos are in src/world/Glow.tsx.
 * The grey-box cabin stands in while the model loads, or if it fails (its walls are solid, so Santa
 * is hidden inside it then).
 */
export function Cabin() {
  return (
    <group position={[CABIN.centre.x, 0, CABIN.centre.z]}>
      <ModelBoundary fallback={<GreyBoxCabin />}>
        <Suspense fallback={<GreyBoxCabin />}>
          <CabinModel />
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

function CabinModel() {
  const { scene } = useAsset('cabin');
  useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }, [scene]);
  return (
    <>
      <primitive object={scene} />
      <mesh geometry={interiorGeometry} material={interiorMaterial} />
      <OfficeSign />
    </>
  );
}

/** Vertex colours from `colorAt(x, y, z)` (model metres). */
function paint(g: BufferGeometry, colorAt: (x: number, y: number, z: number) => Color) {
  const pos = g.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const c = colorAt(pos.getX(i), pos.getY(i), pos.getZ(i));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

/**
 * The room seen through the windows: an inside-out box, unlit, glowing warm round a lamp under the
 * ceiling and darker into the corners, so the windows read as lit without a real light (a light
 * would add a light loop to every lit fragment in the scene; ADR 0013). The log wall is 0.6 m
 * deep, so from the 60° play camera the window sills hide most of the room: each sill gets a warm
 * glow too, brightest at its inner edge, as if lamplight fell on it. One mesh, one draw call.
 */
const interiorGeometry = (() => {
  const { centre, size } = CABIN_MODEL.interior;
  const [w, h, d] = size;
  const dark = new Color(PALETTE.cabinFloor);
  const lamp = new Color(PALETTE.lamp);
  const room = paint(new BoxGeometry(w, h, d, 4, 2, 4), (x, y, z) => {
    // Distance from a lamp near the ceiling, in half-room units.
    const r = Math.hypot(x / (w / 2), (y - h * 0.3) / h, z / (d / 2));
    return dark.clone().lerp(lamp, Math.max(0, Math.min(1, 1.25 - r * 0.6)));
  }).translate(centre[0], centre[1], centre[2]);
  const sills = CABIN_MODEL.sills.map(({ x, y, z }) => {
    // Faces down, so the inside-out (back-side) material draws it seen from above.
    const g = new PlaneGeometry(x[1] - x[0], z[1] - z[0]).rotateX(Math.PI / 2);
    g.translate((x[0] + x[1]) / 2, y + 0.01, (z[0] + z[1]) / 2);
    return paint(g, (_x, _y, zz) =>
      lamp.clone().lerp(dark, Math.max(0, (zz - z[0]) / (z[1] - z[0])) * 0.45),
    );
  });
  const merged = mergeGeometries([room, ...sills]);
  if (!merged) throw new Error('cabin interior: mergeGeometries failed');
  return merged;
})();
const interiorMaterial = new MeshBasicMaterial({ vertexColors: true, side: BackSide });

/** Canvas size of the sign text: the board's 2.2 × 0.78 m at about 230 px per metre. */
const SIGN_W = 512;
const SIGN_H = 182;

/** The sign's text, in the board's cream paint, fitted to the board's width. */
function signTexture(text: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = SIGN_W;
  c.height = SIGN_H;
  const g = c.getContext('2d');
  if (g) {
    let size = 92;
    const font = (px: number) => `800 ${px}px ${FONT_STACK}`;
    g.font = font(size);
    while (size > 24 && g.measureText(text).width > SIGN_W * 0.9) {
      size -= 4;
      g.font = font(size);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.14;
    g.strokeStyle = PALETTE.woodDark;
    g.strokeText(text, SIGN_W / 2, SIGN_H / 2);
    g.fillStyle = PALETTE.cream;
    g.fillText(text, SIGN_W / 2, SIGN_H / 2);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function OfficeSign() {
  const t = useT();
  const text = t('world.officeSign');
  // A canvas does not load fonts by itself: draw the sign again once Nunito is in (T-059).
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    let live = true;
    void loadFont(800, text).then(() => {
      if (live) setFontReady(true);
    });
    return () => {
      live = false;
    };
  }, [text]);
  return <SignBoard key={fontReady ? 'font' : 'fallback'} text={text} />;
}

function SignBoard({ text }: { text: string }) {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        map: signTexture(text),
        transparent: true,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [text],
  );
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  const [w, h] = CABIN_MODEL.sign.size;
  return (
    <mesh position={CABIN_MODEL.sign.centre} material={material}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

/** Grey-box cabin (T-010), shown while the model loads or if it cannot. */
function GreyBoxCabin() {
  const { halfWidth: hw, halfDepth: hd, height } = CABIN;
  return (
    <>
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
    </>
  );
}
