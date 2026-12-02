/**
 * Shipped 3D assets (T-052). `pnpm assets` builds each raw Meshy GLB into `public/assets/<output>`;
 * the output prefix picks its budget in tools/asset-budgets.json. Raw sources are local only and
 * gitignored (ADR 0008); their provenance files are committed.
 */
import type { CleanupStep, StaticScale } from './cleanup.ts';
import type { PieceRigProfile, SplitRigProfile } from './rig.ts';

export interface AssetConfig {
  /** Manifest id (src/game/assets.manifest.ts). */
  id: string;
  /** Raw Meshy GLB, relative to the project root. */
  source: string;
  /** Provenance sidecar, relative to the project root. */
  provenance: string;
  /** Output path under public/assets/. */
  output: string;
  /** Longest texture side in pixels after resizing. */
  textureSize: number;
  /** Characters: split-part rig shipped as one rigid skinned mesh; Meshy's clips are dropped. */
  rig?: SplitRigProfile;
  /** Unrigged models built from separate pieces: hand-placed joints, shipped like `rig`. */
  pieces?: PieceRigProfile;
  /** Static models: clean-up steps on the raw mesh, in raw Meshy units (tools/assets/cleanup.ts). */
  cleanup?: CleanupStep[];
  /** Static models: scale from raw Meshy units to metres (one factor or x, y, z), baked in. */
  scale?: StaticScale;
  /** Static models: turn about +y in degrees, baked in. */
  turnY?: number;
  /**
   * Static models: a far LOD. The texture is baked into vertex colours, then meshopt simplifies the
   * mesh (Meshy's fragmented UV atlas tears under simplification).
   */
  simplify?: { ratio: number; error: number };
}

/** Mary, measured in T-051 (docs/art/spike.md, "Rig test"). Metres, bind pose (T-pose, 1.6 m). */
const MARY_RIG: SplitRigProfile = {
  // Crossbody bag on the left hip, with the tools sticking out of it.
  torsoBoxes: [{ x: [0.05, 0.4], y: [0.42, 0.85] }],
  chestY: 0.85,
  armMinY: 0.8,
  torsoBand: [0.7, 0.86],
  // The hood's rim stands up behind her neck to 1.105 m, above the neck cut (1.031 m): measured by
  // paint round the neck, the rim is 0.15 m or more from the neck's axis at the back (0.09 at the
  // sides), the neck and hair within 0.063 m; the hair at the back starts above 1.11 m (T-057).
  collar: { centre: [0, -0.035], radius: 0.085, behindZ: -0.06, top: 1.11 },
  // A level hip cut under the hoodie (T-095): measured by texture colour, its hem's lowest edge is
  // 0.556 m at the front and 0.587 m at the back, under the hip joints (0.593 m). Cut through the
  // hip joints, the hem's bottom band swung with the thighs as red shards.
  hemY: 0.55,
  balls: ['LeftArm', 'RightArm'],
  ballProbe: 0.08,
};

/**
 * Santa (T-053), 1.75 m, one welded mesh. Measured from height slices of the raw model: the coat
 * hem (fur trim) ends at 0.40 m and its underside meets the trouser legs just above that, the belly is wider than the shoulders (0.45 m against 0.34 m),
 * and the beard hangs over the chest from the mouth to 0.95 m.
 */
const SANTA_RIG: SplitRigProfile = {
  torsoBoxes: [],
  chestY: 0.95,
  armMinY: 0.95,
  // Keeps the belly and beard beside a lowered arm on the torso.
  armRadius: 0.19,
  torsoBand: [1.0, 1.12],
  // His head sits in his shoulders with the beard over the chest: no plane separates them.
  fuseHead: true,
  hemY: 0.38,
  balls: ['LeftArm', 'RightArm'],
  ballProbe: 0.12,
};

/**
 * Pip (T-053), 1.10 m, head and hat about half his height. Measured as Santa: the neck is
 * narrowest at 0.58–0.63 m, the tunic hem ends at 0.20 m (his knees are under it), and his
 * curled shoes leave the two ankle joints uneven.
 */
const PIP_RIG: SplitRigProfile = {
  torsoBoxes: [],
  chestY: 0.6,
  // Below the gold cuff round the top of the sleeve (its underside reaches 0.44 m): at 0.46 the
  // cuff's lower edge stayed on the torso and stuck out as gold shards once the arm swung down
  // (T-057, ADR 0009). Nothing of the torso lies past the shoulder plane between 0.40 and 0.46.
  armMinY: 0.42,
  // Measured from the shoulder–wrist line (T-096): the gold cuff reaches 0.093 m (left; right
  // 0.088), but past the shoulder plane and above armMinY the arm also took the tunic's sides down
  // to the belt, out to 0.18 m, which stuck out as green wings when his arms went up (jump, beam)
  // or forward (worry, walk). Within 0.1 m the arm keeps its cuff; the tunic stays on the torso.
  armRadius: 0.1,
  torsoBand: [0.47, 0.55],
  neckY: 0.61,
  hemY: 0.2,
  symmetricLegs: true,
  balls: ['LeftArm', 'RightArm'],
  ballProbe: 0.05,
};

/**
 * The spike reindeer (T-054). Meshy built it from 25 closed pieces: the body with its neck, the
 * head with ears, antlers, eyes, muzzle and nose as their own pieces, two shells per leg, four
 * hooves and the tail. The raw model is 1 m long; ×2 makes it 2.0 m to the antler tips, the size of
 * the grey box (owner, 2026-11-19), with its collider at 1.0 × 2.0 m (src/world/layout.ts). Pivots
 * from the raw pieces, shipped metres (measured at ×1.4, scaled by 2 / 1.4):
 * - legs: the open top loop of each leg shell lies 5 cm into the body, centred at x ±0.08,
 *   z 0.11 (front) and −0.19 (hind) raw; the hinge sits 3 cm below it, still inside the body;
 * - head: on the neck stub, at the centre of the head's open base (raw y 0.10, z 0.25), which the
 *   neck fills;
 * - tail: where it meets the rump (raw z −0.30);
 * - body: mid-body at leg-top height, for whole-body leans.
 */
const REINDEER_RIG: PieceRigProfile = {
  scale: 2,
  joints: [
    {
      name: 'Body',
      pivot: [0, 0.857, -0.057],
      regions: [{ x: [-0.143, 0.143], y: [0.786, 1.071], z: [-0.286, 0.143] }],
    },
    {
      name: 'Head',
      parent: 'Body',
      pivot: [0, 1.186, 0.457],
      regions: [{ y: [1.071, 2.857], z: [0.286, 1.429] }],
    },
    {
      name: 'Tail',
      parent: 'Body',
      pivot: [0, 0.943, -0.6],
      regions: [{ y: [0.714, 1.429], z: [-1.429, -0.643] }],
    },
    {
      name: 'LeftFrontLeg',
      parent: 'Body',
      pivot: [0.164, 0.829, 0.214],
      regions: [{ x: [0, 0.714], y: [0, 0.714], z: [0, 0.714] }],
    },
    {
      name: 'RightFrontLeg',
      parent: 'Body',
      pivot: [-0.164, 0.829, 0.214],
      regions: [{ x: [-0.714, 0], y: [0, 0.714], z: [0, 0.714] }],
    },
    {
      name: 'LeftHindLeg',
      parent: 'Body',
      pivot: [0.171, 0.829, -0.379],
      regions: [{ x: [0, 0.714], y: [0, 0.714], z: [-0.857, 0] }],
    },
    {
      name: 'RightHindLeg',
      parent: 'Body',
      pivot: [-0.171, 0.829, -0.379],
      regions: [{ x: [-0.714, 0], y: [0, 0.714], z: [-0.857, 0] }],
    },
  ],
};

/**
 * Santa's office (T-055). Raw: 1.0 × 0.84 × 0.80, door at +z. The log walls span 0.86 × 0.68; × 7.6
 * makes them 6.5 × 5.2 m, the grey box's collider (6.8 × 5.2 m, src/world/layout.ts), and 2.9 m
 * high under the eaves (grey box 3 m). Each window is a 9 mm slab pressed into the front logs with
 * its glass only painted on, and solid logs run behind it (front wall z 0.226–0.300). The holes are
 * the painted glass, measured from the texture: the horizontal glazing bar is paint and goes with
 * the glass; the vertical bar is its own piece and stays.
 */
const CABIN_WINDOWS: CleanupStep = {
  kind: 'cutHole',
  holes: [
    { x: [-0.279, -0.166], y: [-0.249, -0.131], z: [0.2, 0.34], bars: 1 },
    { x: [0.17, 0.28], y: [-0.249, -0.131], z: [0.2, 0.34], bars: 1 },
  ],
};

/**
 * The sleigh (T-055). Raw: 1.0 long in x, front (the runner curls) at −x, backrest at +x; × 3.2 makes
 * it 3.2 m long, the grey box's collider length. No clean-up: the four thin pieces in the side walls
 * (6–12 mm, 73 triangles, at raw z ±0.20 and ±0.24) are the red side panels' outer and inner faces,
 * not leftovers. The walls' 390-triangle pieces are open frames, so dropping the four leaves holes
 * through both sides (renders in docs/art/t055/, ADR 0011). Kept until the owner decides.
 */

/**
 * Snowall's pole (T-055). The pole is a separate tapering cone that runs up inside the closed screen
 * panel to y 0.26 and pokes through both screen faces. The panel's underside is at y 0.007 on the
 * pole's axis and 0.015 at its rim, so the cut at 0.02 stays inside the panel and needs no cap.
 */
const SNOWALL_POLE_TRIM: CleanupStep = {
  kind: 'trimPiece',
  select: { region: { x: [-0.05, 0.05], y: [-0.3, 0.1] } },
  aboveY: 0.02,
};

/**
 * Snowall's camera on top of the panel (2026-11-29, owner): its own part, so the game can turn it
 * to follow Mary. Raw, measured: the panel reaches y 0.389; the camera is one closed piece of 378
 * triangles, y 0.379..0.500 (its rounded underside sinks 1 cm into the panel), centre y 0.439, its
 * painted lens facing +z. The only piece whose centre lies above the panel's top. It keeps the
 * model's texture (the lens is paint) under plain white, so it looks as before.
 */
const SNOWALL_CAMERA: CleanupStep = {
  kind: 'splitPart',
  select: { region: { y: [0.39, 0.5] } },
  material: { name: 'camera', color: '#ffffff', keepTexture: true },
  triangles: 378,
};

/**
 * Roof and ground props (T-056), each raw model 1.0 on its longest side. Clean-ups are the owner's
 * (task T-056, 2026-11-19); triangle counts and paint are what the raw models hold, so a regenerated
 * model fails the build instead of being cut or tinted in the wrong place.
 */

/** The globe (route): sphere, meridian arc with its stem, round base. The stand goes tan-brown. */
const GLOBE_STAND_TINT: CleanupStep = {
  kind: 'tintPieces',
  // The arc with its stem (0.14 thick) and the base (0.24 high); the sphere is 0.61 across.
  select: { region: {}, maxThickness: 0.3 },
  triangles: 2066,
  // Orange-peach clay.
  source: { rgb: [239, 144, 91], tolerance: 20 },
  color: '#a5703f',
};

/** The dish (comms): the ragged plate under the mound goes, the olive mound turns grey. */
const DISH_PLATE: CleanupStep = {
  kind: 'dropPieces',
  // 0.05 thick, under everything (y −0.500..−0.454).
  select: { region: { y: [-0.5, -0.45] }, maxThickness: 0.06 },
  triangles: 300,
};
const DISH_MOUND_TINT: CleanupStep = {
  kind: 'tintPieces',
  // The mound: y −0.459..−0.204, 0.37 wide; the neck and knobs above it are smaller pieces.
  select: { region: { y: [-0.4, -0.3] }, span: { x: [0.3, 0.45] } },
  triangles: 301,
  // Olive clay.
  source: { rgb: [140, 127, 76], tolerance: 20 },
  color: '#a9a7a2',
};

/**
 * The scroll (gift list): two scrolls crossed in a plus. The one along x (1.0 long, 0.27 wide) stays
 * whole; the crossing one along z goes: its sheet with one roll (0.29 wide) and its other roll's core.
 */
const SCROLL_CROSSING_ARM: CleanupStep = {
  kind: 'dropPieces',
  select: { region: {}, span: { x: [0, 0.35] } },
  triangles: 1652,
};

/**
 * The glass dome (weather): one closed piece, a hemisphere with an inner wall on a lip ring at its
 * base (y −0.224..−0.198, out to radius 0.505). Shape only: below the lip's top it turns gold, the
 * rest is glass, and the speckled texture goes.
 */
const DOME_LIP: CleanupStep = {
  kind: 'splitPart',
  belowY: -0.198,
  material: { name: 'gold-lip', color: '#d4a634', metallic: 0.2, roughness: 0.5 },
  triangles: 2086,
};
const DOME_GLASS: CleanupStep = {
  kind: 'splitPart',
  // Pale blue-white with a faint glow of its own, so it reads as glass from the play camera; the low
  // roughness gives the sun a highlight on it. It stands on a cream-topped drum (src/world/
  // hangarProps.ts), so the red roof does not tint it pink.
  material: {
    name: 'glass',
    color: '#e8f2f8',
    opacity: 0.4,
    roughness: 0.05,
    emissive: '#6f8796',
  },
  triangles: 1768,
};

/** The beacon (navigation): the teardrop lamp on the disc (y 0.25..0.50) glows red (owner). */
const BEACON_LAMP: CleanupStep = {
  kind: 'splitPart',
  select: { region: { y: [0.3, 0.45] } },
  material: {
    name: 'lamp',
    color: '#ff5a4a',
    emissive: '#ff2a1a',
    emissiveStrength: 2,
    roughness: 0.4,
  },
  triangles: 632,
};

/**
 * The hangar shell's trims (T-057). Meshy painted them off the bible palette: the three gold bands
 * orange (rendered orange-gold, ADR 0012), the door arches' gold rims the same, and the cream arch
 * faces tan. Each becomes its token; the tint keeps the clay's shading. Raw pieces, measured:
 * bands 0.97 wide and under 0.1 deep at z 0.37, 0 and −0.37; door rims 0.46 × 0.41 on both ends;
 * cream arches 0.77 × 0.58, 1.6 cm thick, on both ends.
 */
const SHELL_GOLD_BANDS: CleanupStep = {
  kind: 'tintPieces',
  select: { region: {}, span: { x: [0.95, 1], z: [0, 0.1] } },
  triangles: 2942,
  // Orange clay.
  source: { rgb: [206, 99, 23], tolerance: 20 },
  color: '#d4a634',
};
const SHELL_DOOR_RIMS: CleanupStep = {
  kind: 'tintPieces',
  select: { region: {}, span: { x: [0.4, 0.5], y: [0.38, 0.43] } },
  triangles: 1696,
  source: { rgb: [205, 114, 25], tolerance: 20 },
  color: '#d4a634',
};
const SHELL_CREAM_ARCHES: CleanupStep = {
  kind: 'tintPieces',
  select: { region: {}, span: { x: [0.7, 0.8], z: [0, 0.03] } },
  triangles: 674,
  // Tan clay.
  source: { rgb: [225, 160, 95], tolerance: 20 },
  color: '#f1e3c4',
};

/**
 * The cabin's snow (T-057): the roof slab and the chimney's cap were painted tan (rendered tan, ADR
 * 0011); both become cream. Raw: the roof 1.0 × 0.47 × 0.80, the cap 0.19 × 0.08 × 0.18 on top of
 * the chimney (centre y 0.38).
 */
const CABIN_ROOF_SNOW: CleanupStep = {
  kind: 'tintPieces',
  select: { region: {}, span: { x: [0.95, 1.05] } },
  triangles: 900,
  source: { rgb: [218, 180, 140], tolerance: 20 },
  color: '#f1e3c4',
};
const CABIN_CHIMNEY_SNOW: CleanupStep = {
  kind: 'tintPieces',
  select: { region: { y: [0.35, 0.4] }, span: { x: [0.15, 0.2], y: [0.07, 0.09] } },
  triangles: 216,
  source: { rgb: [222, 183, 143], tolerance: 20 },
  color: '#f1e3c4',
};

const MESHY = 'assets-src/meshy';

export const ASSETS: AssetConfig[] = [
  {
    id: 'mary',
    source: `${MESHY}/mary/mary-rigged.glb`,
    provenance: `${MESHY}/mary/mary.provenance.json`,
    output: 'characters/mary.glb',
    textureSize: 1024,
    rig: MARY_RIG,
  },
  {
    id: 'santa',
    source: `${MESHY}/santa/santa-rigged.glb`,
    provenance: `${MESHY}/santa/santa.provenance.json`,
    output: 'characters/santa.glb',
    textureSize: 1024,
    rig: SANTA_RIG,
  },
  {
    id: 'pip',
    source: `${MESHY}/pip/pip-rigged.glb`,
    provenance: `${MESHY}/pip/pip.provenance.json`,
    output: 'characters/pip.glb',
    textureSize: 1024,
    rig: PIP_RIG,
  },
  {
    id: 'reindeer',
    source: `${MESHY}/reindeer/reindeer.glb`,
    provenance: `${MESHY}/reindeer/reindeer.provenance.json`,
    output: 'reindeer/reindeer.glb',
    textureSize: 512,
    pieces: REINDEER_RIG,
  },
  {
    id: 'hangar-shell',
    source: `${MESHY}/hangar-shell/hangar-shell.glb`,
    provenance: `${MESHY}/hangar-shell/hangar-shell.provenance.json`,
    output: 'hangar/shell.glb',
    // 512 showed seam bleed across the red and gold (before texture padding, ADR 0024); the shell is
    // the largest surface on screen.
    textureSize: 1024,
    // Fitted to the grey-box collider (T-056): raw 0.970 wide and 1.000 long become 5.0 × 6.0 m
    // (HANGAR in src/world/layout.ts). The arch keeps its shape (y as x), 3.55 m high, so only the
    // barrel is stretched 16 % along its length.
    scale: [5.1539, 5.1539, 6],
    cleanup: [SHELL_GOLD_BANDS, SHELL_DOOR_RIMS, SHELL_CREAM_ARCHES],
  },
  {
    id: 'prop-stabilizers',
    source: `${MESHY}/prop-stabilizers/prop-stabilizers.glb`,
    provenance: `${MESHY}/prop-stabilizers/prop-stabilizers.provenance.json`,
    output: 'hangar/props/stabilizers.glb',
    // 256 cracked along every UV seam (before texture padding, ADR 0024).
    textureSize: 512,
    // 1.9 m across the blades: two fit along the ridge between the gold bands, clear of the plaque.
    scale: 1.9,
  },
  {
    id: 'prop-route',
    source: `${MESHY}/prop-route/prop-route.glb`,
    provenance: `${MESHY}/prop-route/prop-route.provenance.json`,
    output: 'hangar/props/route.glb',
    textureSize: 512,
    cleanup: [GLOBE_STAND_TINT],
    // 1.6 m tall on the ground, below the door's top (2.1 m).
    scale: 1.6,
  },
  {
    id: 'prop-comms',
    source: `${MESHY}/prop-comms/prop-comms.glb`,
    provenance: `${MESHY}/prop-comms/prop-comms.provenance.json`,
    output: 'hangar/props/comms.glb',
    textureSize: 512,
    cleanup: [DISH_PLATE, DISH_MOUND_TINT],
    // The dish 1.5 m across.
    scale: 1.8,
  },
  {
    id: 'prop-gift-list',
    source: `${MESHY}/prop-gift-list/prop-gift-list.glb`,
    provenance: `${MESHY}/prop-gift-list/prop-gift-list.provenance.json`,
    output: 'hangar/props/gift-list.glb',
    textureSize: 512,
    cleanup: [SCROLL_CROSSING_ARM],
    // 3 m from roll to roll, across the roof.
    scale: 3,
  },
  {
    id: 'prop-weather',
    source: `${MESHY}/prop-weather/prop-weather.glb`,
    provenance: `${MESHY}/prop-weather/prop-weather.provenance.json`,
    output: 'hangar/props/weather.glb',
    // No texture is shipped: glass and gold only.
    textureSize: 512,
    cleanup: [DOME_LIP, DOME_GLASS],
    // 1.8 m across the lip.
    scale: 1.8,
  },
  {
    id: 'prop-filter',
    source: `${MESHY}/prop-filter/prop-filter.glb`,
    provenance: `${MESHY}/prop-filter/prop-filter.provenance.json`,
    output: 'hangar/props/filter.glb',
    textureSize: 512,
    // 1.2 m long and 0.93 m high, its long side against the hangar's left wall.
    scale: 1.2,
    turnY: 90,
  },
  {
    id: 'prop-navigation',
    source: `${MESHY}/prop-navigation/prop-navigation.glb`,
    provenance: `${MESHY}/prop-navigation/prop-navigation.provenance.json`,
    output: 'hangar/props/navigation.glb',
    textureSize: 512,
    cleanup: [BEACON_LAMP],
    // 2.2 m tall on the ridge.
    scale: 2.2,
  },
  {
    id: 'tree-pine',
    source: `${MESHY}/tree-pine/tree-pine.glb`,
    provenance: `${MESHY}/tree-pine/tree-pine.provenance.json`,
    output: 'trees/pine.glb',
    // 256 cracked along every UV seam (before texture padding, ADR 0024).
    textureSize: 512,
  },
  {
    // The outer rows of the tree ring (T-055, ADR 0011): the same pine, fewer triangles, no texture.
    id: 'tree-pine-far',
    source: `${MESHY}/tree-pine/tree-pine.glb`,
    provenance: `${MESHY}/tree-pine/tree-pine.provenance.json`,
    output: 'trees/pine-far.glb',
    textureSize: 512,
    simplify: { ratio: 0.25, error: 0.03 },
  },
  {
    id: 'cabin',
    source: `${MESHY}/cabin/cabin.glb`,
    provenance: `${MESHY}/cabin/cabin.provenance.json`,
    output: 'world/cabin.glb',
    // A large surface on screen, like the hangar shell.
    textureSize: 1024,
    cleanup: [CABIN_ROOF_SNOW, CABIN_CHIMNEY_SNOW, CABIN_WINDOWS],
    scale: 7.6,
  },
  {
    id: 'sleigh',
    source: `${MESHY}/sleigh/sleigh.glb`,
    provenance: `${MESHY}/sleigh/sleigh.provenance.json`,
    output: 'world/sleigh.glb',
    // The hero asset, close up in the cold open and the takeoff.
    textureSize: 1024,
    scale: 3.2,
  },
  {
    id: 'snowall-pole',
    source: `${MESHY}/snowall-pole/snowall-pole.glb`,
    provenance: `${MESHY}/snowall-pole/snowall-pole.provenance.json`,
    output: 'world/snowall-pole.glb',
    // Small and repeated; the face is drawn in code.
    textureSize: 512,
    cleanup: [SNOWALL_POLE_TRIM, SNOWALL_CAMERA],
    // The panel's underside at 1.67 m clears Mary (1.6 m) walking past the pole.
    scale: 3.3,
  },
];
