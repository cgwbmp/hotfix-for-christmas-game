import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Float32BufferAttribute,
  SphereGeometry,
  SRGBColorSpace,
} from 'three';
import { driftInstances, GROUND_PAINT, groundPixel, groundUv, snowPatches } from './forestDressing';
import { Instanced } from './Instanced';
import { PATHS, PATH_WIDTH } from './layout';
import { PALETTE } from './palette';
import * as S from './shapes';
import { groundMesh, SNOW_HEIGHT } from './terrain';

const M = S.MATERIALS;

/** Snow tones for the soft patches, either side of the snow token. */
const SNOW_LIGHT = '#fdfbf6';
const SNOW_SHADE = '#ece6da';
/** The paths' soft edge: the cream token, deeper. */
const PATH_RIM = '#dcc596';

/**
 * Paints the clearing: snow with soft lighter and darker patches, and the cream paths with a soft
 * edge. One canvas, so the ground is one mesh and one draw call (T-055, ADR 0011).
 */
function groundTexture(): CanvasTexture {
  const ppm = GROUND_PAINT.pxPerMetre;
  const c = document.createElement('canvas');
  c.width = (GROUND_PAINT.x[1] - GROUND_PAINT.x[0]) * ppm;
  c.height = (GROUND_PAINT.z[1] - GROUND_PAINT.z[0]) * ppm;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = PALETTE.snow;
    g.fillRect(0, 0, c.width, c.height);
    for (const p of snowPatches()) {
      const { px, py } = groundPixel(p.x, p.z);
      const grad = g.createRadialGradient(px, py, 0, px, py, p.r * ppm);
      grad.addColorStop(0, p.light ? SNOW_LIGHT : SNOW_SHADE);
      grad.addColorStop(1, `${PALETTE.snow}00`);
      g.fillStyle = grad;
      g.fillRect(px - p.r * ppm, py - p.r * ppm, p.r * 2 * ppm, p.r * 2 * ppm);
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const stroke = (width: number, style: string) => {
      g.lineWidth = width * ppm;
      g.strokeStyle = style;
      for (const line of PATHS) {
        g.beginPath();
        line.forEach((p, i) => {
          const { px, py } = groundPixel(p.x, p.z);
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.stroke();
      }
    };
    // A soft, slightly darker rim, then the path itself: cream and snow are close in tone, so the
    // rim gives the path its edge against the snow (T-057; it barely showed before). The softness
    // comes from stacked translucent strokes, not a canvas blur filter (not in every browser).
    for (const extra of [0.9, 0.7, 0.5, 0.3]) stroke(PATH_WIDTH + extra, `${PATH_RIM}40`);
    stroke(PATH_WIDTH, PALETTE.cream);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  // Beyond the painted area the edge (plain snow) stretches to the horizon.
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.flipY = false;
  return t;
}

/**
 * The ground (ADR 0020): the raised snow with its rounded shoulders down to the paths' floor
 * (src/world/terrain.ts), its UVs mapping the painted rectangle onto the clearing.
 */
function groundGeometry(): BufferGeometry {
  const mesh = groundMesh();
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(mesh.position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(mesh.normal, 3));
  g.setAttribute('color', new Float32BufferAttribute(mesh.color, 3));
  const uv: number[] = [];
  for (let i = 0; i < mesh.position.length; i += 3)
    uv.push(...groundUv(mesh.position[i]!, mesh.position[i + 2]!));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(new BufferAttribute(mesh.index, 1));
  g.computeBoundingSphere();
  return g;
}

/** Snowy ground with the cream paths painted on, and soft drifts along the tree line. */
export function Ground() {
  const gl = useThree((s) => s.gl);
  const { geometry, material } = useMemo(() => {
    const map = groundTexture();
    map.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    // Vertex colours: the soft contact shade at the foot of each snow edge (ADR 0020).
    return {
      geometry: groundGeometry(),
      material: S.standard('#ffffff', { roughness: 1, map, vertexColors: true }),
    };
  }, [gl]);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
      geometry.dispose();
    },
    [geometry, material],
  );
  const drifts = useMemo(() => driftInstances(), []);
  return (
    <>
      <mesh geometry={geometry} material={material} receiveShadow />
      {/* Along the tree line, on the raised snow. */}
      <group position-y={SNOW_HEIGHT}>
        <Instanced geometry={driftGeometry} material={M.snow} items={drifts} receiveShadow />
      </group>
    </>
  );
}

/** A dome: the top half of a sphere, squashed per drift by its instance scale. */
const driftGeometry = new SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2);
