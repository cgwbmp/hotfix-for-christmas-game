import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from './palette';
import { HANGAR_SHELL_MODEL } from './setPieces';

/**
 * The hangar system props built in code (T-056, ADR 0012), in a hangar's own metres (centre at the
 * origin, door at +z), all laid on the shell's measured curve (HANGAR_SHELL_MODEL): the engine's
 * pipes, the stealth cloth, the filter's roof hatch, and the bend that lays the gift-list scroll
 * over the roof. Also the plaque sign above each hangar (T-013). Pure geometry; Hangars.tsx and
 * Plaques.tsx give them materials.
 */

/**
 * The barrel's cross-section as a smooth curve in the x–y plane, from the left wall's foot over the
 * ridge to the right wall's foot. Arc length `s` runs from 0 at the ridge, positive towards +x.
 */
const ROOF_CURVE = (() => {
  const half = HANGAR_SHELL_MODEL.profile;
  const pts = [
    ...[...half].reverse().map(([x, y]) => new Vector3(-x, y, 0)),
    ...half.slice(1).map(([x, y]) => new Vector3(x, y, 0)),
  ];
  return new CatmullRomCurve3(pts, false, 'centripetal');
})();

/** Arc length from the ridge down to either wall's foot, in metres. */
export const ROOF_HALF_ARC = ROOF_CURVE.getLength() / 2;

export interface RoofPoint {
  x: number;
  y: number;
  /** Unit tangent towards +s. */
  tx: number;
  ty: number;
  /** Unit normal out of the roof. */
  nx: number;
  ny: number;
}

/** The roof's surface at arc length `s` from the ridge (clamped to the walls' feet). */
export function roofAt(s: number): RoofPoint {
  const u = Math.min(1, Math.max(0, (s + ROOF_HALF_ARC) / (2 * ROOF_HALF_ARC)));
  const p = ROOF_CURVE.getPointAt(u);
  const t = ROOF_CURVE.getTangentAt(u);
  return { x: p.x, y: p.y, tx: t.x, ty: t.y, nx: -t.y, ny: t.x };
}

/** Height of the roof's top at `x` (the ridge's height beyond the walls is not defined: 0). */
export function roofHeight(x: number): number {
  const half = HANGAR_SHELL_MODEL.profile;
  const ax = Math.abs(x);
  for (let i = 1; i < half.length; i++) {
    const [x0, y0] = half[i - 1]!;
    const [x1, y1] = half[i]!;
    if (ax <= x1) return y0 + ((y1 - y0) * (ax - x0)) / (x1 - x0);
  }
  return 0;
}

/** Writes one colour into every vertex (merged props draw in one call with vertex colours). */
function tinted(g: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const n = g.getAttribute('position').count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    return g;
  });
  const out = mergeGeometries(flat, false);
  if (!out) throw new Error('hangar props: mergeGeometries failed');
  return out;
}

/**
 * The roof at arc length `s` from the ridge, carried on past the wall's foot along the ground
 * outwards, so a long sheet laid over the roof ends on the snow instead of bunching at the foot.
 */
function roofOrGroundAt(s: number): RoofPoint {
  if (Math.abs(s) <= ROOF_HALF_ARC) return roofAt(s);
  const foot = roofAt(Math.sign(s) * ROOF_HALF_ARC);
  const out = Math.sign(s);
  return { x: foot.x + out * (Math.abs(s) - ROOF_HALF_ARC), y: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
}

/**
 * Lays a model over the roof (the gift-list scroll): its x runs along the roof's curve from arc
 * length `startArc`, and on along the ground past the wall's foot; its y becomes height above that
 * surface, its z stays. `flatten(x)` is subtracted from y first, so a sheet that humps up between
 * its rolls lies on the roof. Normals turn with the surface. Changes `g` in place.
 */
export function drapeOverRoof(
  g: BufferGeometry,
  { startArc, flatten = () => 0 }: { startArc: number; flatten?: (x: number) => number },
): BufferGeometry {
  g.computeBoundingBox();
  const minX = g.boundingBox!.min.x;
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const eps = 1e-3;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const r = roofOrGroundAt(startArc + (x - minX));
    const h = pos.getY(i) - flatten(x);
    pos.setXY(i, r.x + r.nx * h, r.y + r.ny * h);
    if (nor) {
      // Undo the sheet's own slope, then turn with the roof.
      const slope = Math.atan2(flatten(x + eps) - flatten(x - eps), 2 * eps);
      const a = Math.atan2(r.ty, r.tx) - slope;
      const nx = nor.getX(i);
      const ny = nor.getY(i);
      nor.setXY(i, nx * Math.cos(a) - ny * Math.sin(a), nx * Math.sin(a) + ny * Math.cos(a));
    }
  }
  pos.needsUpdate = true;
  if (nor) nor.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const PIPE_RADIUS = 0.15;
// Redder than the shell's gold bands, which the shell's texture paints a deep orange-gold.
const PIPE_ORANGE = '#ea5f1c';
const COUPLING_BROWN = PALETTE.woodDark;

/** A point `lift` metres out of the roof at arc length `s`, at depth `z`. */
function onRoof(s: number, lift: number, z: number): Vector3 {
  const r = roofAt(s);
  return new Vector3(r.x + r.nx * lift, r.y + r.ny * lift, z);
}

/** A fat clay coupling ring round a pipe at `p`, along `dir`. */
function coupling(p: Vector3, dir: Vector3): BufferGeometry {
  const g = new CylinderGeometry(PIPE_RADIUS * 1.4, PIPE_RADIUS * 1.4, 0.2, 8, 1, true);
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize());
  g.applyMatrix4(new Matrix4().compose(p, q, new Vector3(1, 1, 1)));
  return tinted(g, COUPLING_BROWN);
}

/** An orange pipe through `points` (a smooth curve), with a brown coupling at each of `rings` (0..1). */
function pipe(points: Vector3[], rings: number[], segments: number): BufferGeometry[] {
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  const parts = [tinted(new TubeGeometry(curve, segments, PIPE_RADIUS, 7, false), PIPE_ORANGE)];
  for (const u of rings) parts.push(coupling(curve.getPointAt(u), curve.getTangentAt(u)));
  return parts;
}

/**
 * The engine's pipes (the reference's orange pipework): two pipes arching over the roof on its
 * curve from foot to foot, a raised loop along the ridge, and three pipes coming out of the left
 * wall and bending down into the snow, all with brown couplings. One mesh with vertex colours.
 */
export function enginePipes(): BufferGeometry {
  // Hugging the roof; at the walls' feet the pipes stand 0.32 m out, within Mary's reach of the
  // collider (she stops 0.45 m off it).
  const lift = PIPE_RADIUS + 0.02;
  const parts: BufferGeometry[] = [];
  const foot = ROOF_HALF_ARC;
  // Arches over the roof, ending a little under the snow at both feet.
  for (const z of [-1.25, 1.05]) {
    const pts: Vector3[] = [];
    for (let k = 0; k <= 24; k++) pts.push(onRoof(-foot + (2 * foot * k) / 24, lift, z));
    pts[0]!.y = -0.1;
    pts.at(-1)!.y = -0.1;
    parts.push(...pipe(pts, [0.12, 0.5, 0.88], 40));
  }
  // A loop standing up from the ridge, along its length, as in the reference.
  const top = roofHeight(-0.55);
  parts.push(
    ...pipe(
      [
        new Vector3(-0.55, top - 0.05, -1.95),
        new Vector3(-0.55, top + 0.45, -1.85),
        new Vector3(-0.55, top + 0.55, -1.2),
        new Vector3(-0.55, top + 0.45, -0.45),
        new Vector3(-0.55, top - 0.05, -0.35),
      ],
      [0.5],
      24,
    ),
  );
  // Out of the left wall at shoulder height, an elbow, then down the wall into the snow, close
  // enough that Mary, held 0.45 m off the hangar's collider, does not walk into them.
  // Between the gold bands (z 0 and ±2.2, each ±0.22).
  const hug = PIPE_RADIUS + 0.02;
  for (const z of [-1.75, -0.45, 1.65]) {
    const s = -foot + 1.6;
    const pts = [onRoof(s, -0.05, z), onRoof(s + 0.15, 0.32, z)];
    for (let k = 0; k <= 6; k++) pts.push(onRoof(s - 0.35 - ((1.25 - 0.0) * k) / 6, hug, z));
    pts.at(-1)!.y = -0.1;
    parts.push(...pipe(pts, [0.12, 0.7], 28));
  }
  return merged(parts);
}

/** Extra lift so a sheet clears the gold bands, which stand proud of the barrel. */
function overBands(z: number): number {
  const { bands, bandHalfWidth, bandProud } = HANGAR_SHELL_MODEL;
  let lift = 0;
  for (const b of bands) {
    const t = Math.max(0, 1 - Math.max(0, Math.abs(z - b) - bandHalfWidth) / 0.25);
    lift = Math.max(lift, bandProud * t * t * (3 - 2 * t));
  }
  return lift;
}

/**
 * The stealth cloak (the reference's shimmering cloth): a sheet laid over the back two thirds of
 * the roof and down the right side, where it spreads onto the snow; the left side ends at mid
 * height. Soft folds run down the sides, growing towards the hem, and the front edge sags in
 * scallops. Faces both ways (the hem's underside shows).
 */
export function stealthCloth(): BufferGeometry {
  const [zBack, zFront] = [-3.15, 0.75];
  const sLeft = -ROOF_HALF_ARC + 1.0;
  const sRight = ROOF_HALF_ARC;
  // Past the right wall's foot the sheet lies on the snow for this far.
  const spread = 0.55;
  const g = new PlaneGeometry(1, 1, 40, 24);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const s = sLeft + u * (sRight + spread - sLeft);
    // How far down the side, 0 on the ridge, 1 at a hem: folds grow towards the hems.
    const down = Math.min(1, Math.abs(s) / ROOF_HALF_ARC);
    const fold =
      0.09 * down ** 1.3 * (1 + Math.sin(v * 19 + s * 0.7)) +
      0.025 * Math.sin(v * 31 + u * 9) * down;
    let z = zBack + v * (zFront - zBack);
    // The front edge sags in scallops, deepest down the sides.
    if (v > 0.98) z -= 0.18 * down * (0.5 + 0.5 * Math.sin(u * 23));
    let p: Vector3;
    if (s <= sRight) {
      p = onRoof(s, 0.05 + fold + overBands(z), z);
      // Past the barrel's back end the sheet droops over the blind arch.
      const over = Math.max(0, -2.8 - z);
      p.y -= over * 2.4;
    } else {
      // On the snow beyond the right wall, slightly raised so it does not flicker with the ground.
      const f = onRoof(sRight, 0, z);
      p = new Vector3(f.x + (s - sRight) + fold * 0.6, 0.03 + fold * 0.4, z);
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * A shadow stand-in for one stabilizer propeller (`hangar/props/stabilizers.glb` at × 1.9, 4.2k
 * triangles): two crossed blades 1.9 m long and 0.3 m wide at 0.85–1.05 m, and the stem, in
 * 48 triangles. Drawn only into the shadow map (SHADOW_ONLY_LAYER), where the soft sun shadow
 * cannot tell them apart.
 */
export function propellerShadow(): BufferGeometry {
  const blade = (turn: number) =>
    new BoxGeometry(1.86, 0.1, 0.3).rotateY(turn).translate(0, 0.95, 0);
  const stem = new CylinderGeometry(0.1, 0.12, 0.9, 6).translate(0, 0.45, 0);
  return merged([blade(0), blade(Math.PI / 2), stem]);
}

/**
 * A shadow stand-in for the beacon tower (`hangar/props/navigation.glb` at × 2.2, 4.4k triangles),
 * measured on the shipped model: four legs leaning in from 0.42 m off the axis at the base (y 0.11)
 * to 0.18 m under the disc (y 1.6), at 32° + k·90° round it, and the lamp's disc (radius 0.33,
 * y 1.56–1.69). The thin braces and the flat base plate are left out; the glowing lamp casts none.
 */
export function beaconShadow(): BufferGeometry {
  const legs = [0, 1, 2, 3].map((k) => {
    const a = ((32 + 90 * k) * Math.PI) / 180;
    const from = new Vector3(0.42 * Math.cos(a), 0.11, 0.42 * Math.sin(a));
    const to = new Vector3(0.18 * Math.cos(a), 1.6, 0.18 * Math.sin(a));
    const dir = to.clone().sub(from);
    const leg = new BoxGeometry(0.12, dir.length(), 0.12);
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    return leg.applyMatrix4(
      new Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new Vector3(1, 1, 1)),
    );
  });
  const disc = new CylinderGeometry(0.33, 0.33, 0.13, 10).translate(0, 1.625, 0);
  return merged([...legs, disc]);
}

/**
 * The weather dome's base (T-056): a squat gold drum, as wide as the dome's lip, whose bottom sinks
 * into the curved roof and whose flat blue-grey top the dome stands on, so the glass shows a cool
 * floor rather than the red roof. Origin at the top's centre.
 */
export function domePlinth(radius: number, depth: number): BufferGeometry {
  const side = new CylinderGeometry(radius, radius, depth, 24, 1, true).translate(0, -depth / 2, 0);
  const top = new CylinderGeometry(radius * 0.97, radius * 0.97, 0.02, 24, 1).translate(
    0,
    -0.01,
    0,
  );
  return merged([tinted(side, PALETTE.gold), tinted(top, '#b9c6ce')]);
}

/**
 * The filter's roof hatch (the reference's small square hatch on the ridge): a squat box, a lid a
 * little wider than it, and a handle bar. One mesh with vertex colours.
 */
export function filterHatch(): BufferGeometry {
  const box = new BoxGeometry(0.62, 0.32, 0.62).translate(0, 0.16, 0);
  const lid = new BoxGeometry(0.72, 0.08, 0.72).translate(0, 0.36, 0);
  const handle = new BoxGeometry(0.34, 0.07, 0.09).translate(0, 0.44, 0.12);
  return merged([tinted(box, '#8d7d68'), tinted(lid, PALETTE.woodDark), tinted(handle, '#d8d8dc')]);
}

/** A rounded rectangle centred on the origin. */
function roundedRect(w: number, h: number, r: number): Shape {
  const [x, y] = [-w / 2, -h / 2];
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** A clay slab of `shape`, `depth` thick, from z `z0` towards +z, softly bevelled. */
function slab(
  shape: Shape,
  depth: number,
  z0: number,
  bevel = 0,
  curveSegments = 2,
): BufferGeometry {
  const g = new ExtrudeGeometry(shape, {
    depth,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  return g.translate(0, 0, z0);
}

/** Half the board's thickness: the painted faces sit on both sides of it. */
const BOARD_HALF = 0.06;

/**
 * The plaque (T-013, T-056): one clay sign board, with the "!" on its front (+z) and the check on
 * its back, so the solve flip (T-029) only turns it half round. The two icons differ in shape as
 * well as colour (SPEC "Look"). Origin at the board's centre, as the grey box. With `post`, a short
 * post hangs below it (the marker over Santa's door); the hangars' signs rest on the shell above
 * the door instead. One mesh with vertex colours.
 *
 * The faces also differ in tone (T-057), so they part in greyscale and at phone size, where the
 * icons are a few pixels: the "!" is dark red on a light cream panel, the check light cream on a
 * dark evergreen panel.
 */
export function plaqueSign({ post }: { post: boolean }): BufferGeometry {
  const frame = tinted(
    slab(roundedRect(1.02, 1.02, 0.2), 2 * BOARD_HALF, -BOARD_HALF, 0.04, 3),
    PALETTE.wood,
  );
  // Flat painted panels: only their caps show.
  const face = (z: number, turn: number, colour: string) =>
    tinted(
      new ShapeGeometry(roundedRect(0.86, 0.86, 0.14), 3).rotateY(turn).translate(0, 0, z),
      colour,
    );
  // The frame's bevel adds 0.04 to each side: its faces are at z ±0.10, the painted panels just
  // in front of them, the icons raised on the panels.
  const front = BOARD_HALF + 0.045;
  // "!": a rounded bar and a round dot, raised on the front face.
  const bar = tinted(
    slab(roundedRect(0.17, 0.44, 0.08), 0.04, front).translate(0, 0.12, 0),
    PALETTE.red,
  );
  const dot = tinted(
    new CylinderGeometry(0.095, 0.095, 0.04, 10, 1)
      .rotateX(Math.PI / 2)
      .translate(0, -0.26, front + 0.02),
    PALETTE.red,
  );
  // The check, built on the front and turned half round onto the back, so it reads right once the
  // board has flipped.
  const tick = (w: number, h: number, x: number, y: number, rot: number) =>
    slab(roundedRect(w, h, 0.08), 0.04, front)
      .rotateZ(rot)
      .translate(x, y, 0);
  const check = tinted(
    merged([tick(0.17, 0.36, -0.17, -0.07, 0.75), tick(0.17, 0.68, 0.12, 0.04, -0.62)]).rotateY(
      Math.PI,
    ),
    PALETTE.cream,
  );
  const parts = [
    frame,
    face(BOARD_HALF + 0.045, 0, PALETTE.cream),
    face(-BOARD_HALF - 0.045, Math.PI, PALETTE.evergreen),
    bar,
    dot,
    check,
  ];
  if (post)
    parts.push(
      tinted(new CylinderGeometry(0.06, 0.07, 0.9, 8).translate(0, -0.95, 0), PALETTE.wood),
    );
  return merged(parts);
}
