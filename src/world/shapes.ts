import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HANGAR } from './layout';
import { PALETTE } from './palette';

/** Placeholder grey-box shapes (T-010). Final models replace them in T-053…T-056. */

function placed(g: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): BufferGeometry {
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const nonIndexed = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  for (const p of nonIndexed) {
    if (!p.getAttribute('uv')) continue;
    p.deleteAttribute('uv');
  }
  const merged = mergeGeometries(nonIndexed, false);
  if (!merged) throw new Error('mergeGeometries failed');
  merged.computeVertexNormals();
  return merged;
}

const R = HANGAR.halfWidth;
const L = HANGAR.halfLength;

/** Red arched shed: a half-cylinder along z, door end at +z. */
export const hangarShell = placed(
  new CylinderGeometry(R, R, L * 2, 28, 1, false, Math.PI / 2, Math.PI),
  0,
  0,
  0,
  Math.PI / 2,
);

/** Cream arch on the front face. */
export const hangarArch = placed(new CircleGeometry(R - 0.25, 28, 0, Math.PI), 0, 0, L + 0.02);

/** The door, darker red, inside the arch. */
export const hangarDoor = placed(new CircleGeometry(1.35, 20, 0, Math.PI), 0, 0, L + 0.04);

/** Gold bands around the shell. */
export const hangarBands = merge(
  [-L + 0.1, -L / 3, L / 3, L - 0.1].map((z) =>
    placed(new TorusGeometry(R + 0.04, 0.09, 6, 28, Math.PI), 0, 0, z),
  ),
);

/** Reindeer body: torso, neck and four legs, facing +z. */
export const reindeerBody = merge([
  placed(new BoxGeometry(0.5, 0.5, 1.0), 0, 0.85, 0),
  placed(new BoxGeometry(0.25, 0.45, 0.25), 0, 1.2, 0.42, -0.4),
  ...[-0.17, 0.17].flatMap((x) => [
    placed(new BoxGeometry(0.12, 0.6, 0.12), x, 0.3, 0.38),
    placed(new BoxGeometry(0.12, 0.6, 0.12), x, 0.3, -0.38),
  ]),
]);

/** Reindeer head with antlers. */
export const reindeerHead = merge([
  placed(new BoxGeometry(0.32, 0.3, 0.42), 0, 1.45, 0.62),
  ...[-1, 1].flatMap((s) => [
    placed(new BoxGeometry(0.05, 0.4, 0.05), s * 0.12, 1.75, 0.55, 0, 0, s * -0.4),
    placed(new BoxGeometry(0.05, 0.22, 0.05), s * 0.22, 1.85, 0.6, 0.5, 0, s * -1),
  ]),
]);

/** Locked harness: a gold collar ring around the torso. */
export const harness = placed(new TorusGeometry(0.4, 0.06, 6, 16), 0, 0.85, 0.15);

/** Nova's star tips (gold), positioned at her antler tips. */
export const starTips = merge(
  [-1, 1].map((s) => placed(new OctahedronGeometry(0.1), s * 0.2, 1.97, 0.55)),
);

export const treeFoliage = merge([
  placed(new ConeGeometry(1.5, 2.4, 9), 0, 2.0, 0),
  placed(new ConeGeometry(1.15, 2.0, 9), 0, 3.3, 0),
  placed(new ConeGeometry(0.75, 1.5, 9), 0, 4.4, 0),
]);
export const treeTrunk = placed(new CylinderGeometry(0.22, 0.28, 1.0, 7), 0, 0.5, 0);

export const maryBody = merge([
  placed(new CapsuleGeometry(0.34, 0.5, 4, 10), 0, 0.72, 0),
  // Dark cargo trousers and red sneakers read as a darker base.
]);
export const maryHead = merge([
  placed(new SphereGeometry(0.27, 14, 10), 0, 1.45, 0),
  placed(new SphereGeometry(0.13, 10, 8), 0, 1.72, -0.08),
]);
/** Round glasses: the face marker that shows which way Mary faces. */
export const maryGlasses = merge(
  [-1, 1].map((s) => placed(new TorusGeometry(0.075, 0.022, 6, 12), s * 0.09, 1.47, 0.255)),
);

export const pipBody = placed(new CapsuleGeometry(0.22, 0.3, 4, 10), 0, 0.45, 0);
export const pipHat = placed(new ConeGeometry(0.2, 0.45, 10), 0, 1.0, 0, -0.25);
export const santaBody = placed(new CapsuleGeometry(0.5, 0.5, 4, 12), 0, 0.95, 0);
export const santaBeard = placed(new SphereGeometry(0.3, 12, 10), 0, 1.35, 0.32);
export const santaArm = placed(new BoxGeometry(0.16, 0.6, 0.16), 0, 0.3, 0);

export const plaqueBoard = new BoxGeometry(1.1, 1.1, 0.12);
export const plaquePost = placed(new CylinderGeometry(0.05, 0.05, 0.9, 6), 0, -0.95, 0);
/** Exclamation mark: bar and dot (shape, not colour, tells the state). */
export const iconExclamation = merge([
  placed(new BoxGeometry(0.16, 0.48, 0.06), 0, 0.12, 0.08),
  placed(new BoxGeometry(0.16, 0.16, 0.06), 0, -0.28, 0.08),
]);
/** Check mark: two bars. */
export const iconCheck = merge([
  placed(new BoxGeometry(0.16, 0.34, 0.06), -0.17, -0.06, 0.08, 0, 0, 0.75),
  placed(new BoxGeometry(0.16, 0.66, 0.06), 0.12, 0.04, 0.08, 0, 0, -0.62),
]);

export function standard(color: string, extra: MeshStandardMaterialParameters = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
}

export const MATERIALS = {
  red: standard(PALETTE.red),
  redDark: standard(PALETTE.redDark),
  cream: standard(PALETTE.cream),
  gold: standard(PALETTE.gold, { roughness: 0.5, metalness: 0.2 }),
  evergreen: standard(PALETTE.evergreen),
  wood: standard(PALETTE.wood),
  woodDark: standard(PALETTE.woodDark),
  reindeer: standard(PALETTE.reindeer),
  snow: standard(PALETTE.snow, { roughness: 1 }),
  ink: standard(PALETTE.ink),
  skin: standard('#f0c2a2'),
  silver: standard('#d8d8dc'),
  pip: standard(PALETTE.pip),
  windowLit: standard('#ffd77a', { emissive: '#ffb54a', emissiveIntensity: 0.5 }),
  doorGreen: standard('#3c7a4a'),
  orange: standard('#e07a2e'),
  glass: standard('#cfe8f3', { transparent: true, opacity: 0.6, roughness: 0.2 }),
  cloth: standard('#a9b8b0', { roughness: 0.6, metalness: 0.3 }),
  globeBlue: standard('#3f7fc4'),
} as const;
