import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { ANIM_FPS, prefersReducedMotion } from './animClock';
import { FOOTFALLS, footprintScale, nowMs, worldFx } from './fx';
import { haloTexture } from './Glow';
import { composeInstance } from './Instanced';
import { groundHeight } from './terrain';

const OFF = new Matrix4().makeScale(0, 0, 0);
/** A print's soft oval (m) and its pressed-snow shade. */
const PRINT = { width: 0.28, length: 0.44, color: '#687a94', opacity: 0.8 } as const;

/**
 * Mary's footprints (T-062): one instanced mesh, a ring of the last FOOTFALLS (src/world/fx.ts),
 * each a soft oval laid on the snow at a contact key of her walk. They hold, then fill in with
 * snow in stepped poses and go. Two triangles each; no shadow.
 */
export function Footprints() {
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const mesh = useMemo(() => {
    const m = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({
        map: haloTexture(),
        color: PRINT.color,
        transparent: true,
        opacity: PRINT.opacity,
        depthWrite: false,
      }),
      FOOTFALLS,
    );
    for (let i = 0; i < FOOTFALLS; i++) m.setMatrixAt(i, OFF);
    m.frustumCulled = false;
    return m;
  }, []);
  const frame = useRef(-1);
  useFrame(() => {
    const now = nowMs();
    const f = Math.floor((now / 1000) * ANIM_FPS);
    if (f === frame.current) return;
    frame.current = f;
    place(mesh, now, reduced);
  });
  return <primitive object={mesh} />;
}

/**
 * How high a flat print lies at (x, z): just above the highest ground under it, so on a snow
 * shoulder (ADR 0020) it never sinks into the slope.
 */
function printHeight(x: number, z: number): number {
  const r = PRINT.length / 2;
  let top = groundHeight(x, z);
  for (const [dx, dz] of [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ] as const)
    top = Math.max(top, groundHeight(x + dx, z + dz));
  return top + 0.02;
}

/** Every footprint at `now` (ms), on a new frame of the stop-motion clock. */
function place(mesh: InstancedMesh, now: number, reduced: boolean) {
  worldFx.footfalls.forEach((p, i) => {
    const s = footprintScale((now - p.at) / 1000, reduced);
    mesh.setMatrixAt(
      i,
      s
        ? composeInstance({
            x: p.x,
            y: printHeight(p.x, p.z),
            z: p.z,
            rotX: -Math.PI / 2,
            rotY: p.facing,
            sx: PRINT.width * s,
            sy: PRINT.length * s,
          })
        : OFF,
    );
  });
  mesh.instanceMatrix.needsUpdate = true;
}
