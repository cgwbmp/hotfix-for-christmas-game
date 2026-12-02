/**
 * Where the code-drawn parts sit on the shipped set pieces (T-055, ADR 0011), in each model's own
 * metres (centred on its footprint, base at y = 0, door or screen facing +z). Measured on the raw
 * Meshy models and converted with the scale in tools/assets/config.ts; rerun the measurement if a
 * model is regenerated.
 */

/**
 * Santa's office (`world/cabin.glb`, × 7.6). Raw → shipped: x × 7.6, y (+0.420) × 7.6,
 * z (−0.0005) × 7.6.
 */
export const CABIN_MODEL = {
  /**
   * The empty room behind the walls: inner faces of the side walls at raw x ±0.33, the front wall's
   * back at z 0.226, the back wall at z −0.245, the eaves at y −0.119. The box sits a little inside.
   */
  interior: { centre: [0, 1.12, -0.08], size: [4.86, 2.2, 3.42] },
  /**
   * The blank sign board above the door: raw x −0.161..0.153, y −0.044..0.074, flat front face at
   * z 0.3274 (shipped x −1.22..1.16, y 2.86..3.75, z 2.484). The text sits 1.2 cm in front of it.
   */
  sign: { centre: [-0.03, 3.31, 2.496], size: [2.2, 0.78] },
  /**
   * The window openings `pnpm assets` cuts (tools/assets/config.ts, raw x −0.279..−0.166 and
   * 0.17..0.28, y −0.249..−0.131): their sills, from the back of the front wall (raw z 0.220) to the
   * window's face (0.300).
   */
  sills: [
    { x: [-2.12, -1.262], y: 1.301, z: [1.668, 2.276] },
    { x: [1.292, 2.128], y: 1.301, z: [1.668, 2.276] },
  ],
} as const;

/**
 * Snowall's pole (`world/snowall-pole.glb`, × 3.3). The recessed screen: raw x ±0.30,
 * y 0.065..0.335, at z ±0.040 on both faces but up to ±0.045 where the old pole broke through
 * (shipped ±0.149); the frame's lip stands at 0.06 and more. The face covers the screen with a
 * small margin, at raw 0.047 (shipped 0.155): in front of every screen bump, still inside the lip.
 */
export const SNOWALL_POLE_MODEL = {
  screen: { centre: [0, 2.31, 0.155], size: [1.9, 0.82] },
  /**
   * The camera on top, its own part since 2026-11-29 (`SNOWALL_CAMERA` in tools/assets/config.ts),
   * lens facing +z. The part whose centre lies above `above`, the step's raw y 0.39 (the panel's
   * top is at 2.93; the camera's centre at 3.10). It turns about the vertical through the centre of
   * its base, measured on the shipped GLB: the lowest tenth of its height centres on x −0.008,
   * z −0.002, and its underside is at 2.902 (raw 0.379).
   */
  camera: { above: 2.94, pivot: [-0.008, 2.902, -0.002] },
} as const;

/**
 * The shared hangar shell (`hangar/shell.glb`, T-056), scaled per axis to the grey-box collider:
 * 5.0 m wide (x), 6.0 m long (z), 3.55 m to the top of its gold bands. Measured on the shipped GLB
 * by casting rays down at mid-length (z −1.1) and along the ridge; both sides agree within 3 cm, so
 * one half-profile serves both.
 */
export const HANGAR_SHELL_MODEL = {
  /**
   * The red barrel's outer surface across its width: [x, y] from the ridge to the wall's foot, in
   * metres. The wall is nearly upright below 0.7 m.
   */
  profile: [
    [0, 3.406],
    [0.2, 3.39],
    [0.4, 3.354],
    [0.6, 3.296],
    [0.8, 3.218],
    [1.0, 3.117],
    [1.2, 2.976],
    [1.4, 2.81],
    [1.6, 2.619],
    [1.8, 2.386],
    [2.0, 2.088],
    [2.1, 1.846],
    [2.2, 1.577],
    [2.3, 1.142],
    [2.34, 0.74],
    [2.36, 0],
  ],
  /** The three gold bands round the barrel: centres in z, each about 0.44 m wide and 0.13 m proud. */
  bands: [-2.2, 0, 2.2],
  bandHalfWidth: 0.22,
  bandProud: 0.13,
  /** The barrel runs between the two arched end faces (door at +z, a blind arch at −z). */
  barrelZ: [-2.5, 2.5],
} as const;

/** One placed copy of a prop model, in its hangar's metres: base at `y`, turned `rotY` about +y. */
export interface PropPlacement {
  x: number;
  y: number;
  z: number;
  rotY?: number;
}

const RIDGE = HANGAR_SHELL_MODEL.profile[0][1];

/**
 * Where the system prop models stand (T-056, after references/world.jpeg). Roof props sit on the
 * ridge between the gold bands, mostly on the back half: the plaque floats over the front half
 * (src/world/Plaques.tsx, its post's foot at about z +2.2, y 4.4). Each base sinks a few
 * centimetres, so it meets the curved roof at its sides. Ground props stand where their colliders
 * are (GROUND_PROPS in src/world/layout.ts); the globe is turned so its arc faces away from the wall.
 */
export const PROP_PLACEMENTS = {
  // Two propellers along the ridge, blades on the diagonals.
  stabilizers: [
    { x: 0, y: RIDGE - 0.03, z: -1.1, rotY: Math.PI / 4 },
    { x: 0, y: RIDGE - 0.03, z: 0.95, rotY: Math.PI / 4 },
  ],
  comms: [{ x: 0, y: RIDGE - 0.04, z: -1.05 }],
  // The dome on the front half, as in the reference, standing on its drum (DOME_PLINTH).
  weather: [{ x: 0, y: RIDGE + 0.03, z: 1.1 }],
  navigation: [{ x: 0, y: RIDGE - 0.05, z: -1.1 }],
  // The globe's base centre is 0.066 m off the model's centre, away from its arc.
  route: [{ x: -2.95 - 0.066, y: 0, z: 2.2, rotY: Math.PI }],
  filter: [{ x: -2.76, y: 0, z: 1.5 }],
} as const satisfies Record<string, readonly PropPlacement[]>;

/**
 * The gift-list scroll, laid over the roof from just left of the ridge down the right side (its
 * rolls along the barrel), at the back as in the reference. The sheet's underside humps up to
 * 0.45 m between the rolls (measured on the shipped model: about 0.45 cos(πx/2) for |x| < 1 m);
 * that hump is flattened so the sheet lies on the roof.
 */
export const SCROLL_DRAPE = {
  z: -1.1,
  startArc: -0.3,
  /**
   * Twice the shipped model's size (owner, 2026-12-01): about 6 m long, so it runs from just left
   * of the ridge down the right wall and its lower roll ends on the snow, as in the reference.
   */
  scale: 2,
  /** The hump in the shipped model's own metres (before `scale`). */
  flatten: (x: number) => (Math.abs(x) < 1 ? 0.45 * Math.cos((Math.PI * x) / 2) : 0),
} as const;

/** The filter's roof hatch, on the ridge at the back. */
export const HATCH_PLACEMENT: PropPlacement = { x: 0, y: RIDGE - 0.04, z: -1.1 };

/**
 * The hangar's plaque (T-013, T-056), mounted above the door: the board's centre, tilted towards the
 * play camera like the grey box (Plaques.tsx), with its bottom edge resting on the roof just behind
 * the front arch's rim (z 2.6, y 3.36). Lower and further forward than the grey box's floating sign
 * (y 5.4, z 1.2), so it no longer hides the props on the roof from the play camera; in front of
 * the weather dome. (The hangar labels that sat under it went in T-057.) T-057 made it 15 % larger,
 * for phones, and raised its centre along the tilted board by the 7.7 cm that keeps its lower edge on
 * the roof (was y 3.78, z 2.18).
 */
export const PLAQUE_MOUNT = { y: 3.834, z: 2.126, scale: 1.15 } as const;

/**
 * The drum under the weather dome: as wide as the dome's lip (1.8 m across at × 1.8), its top 3 cm
 * above the ridge, deep enough that its bottom is inside the roof all round (the roof is 0.23 m
 * lower at x ±0.9).
 */
export const DOME_PLINTH = { radius: 0.9, depth: 0.32 } as const;

/**
 * The beacon's lamp (navigation prop, T-056): its centre above the prop's base, measured on the
 * shipped GLB (the `lamp` primitive spans y 1.65..2.20 at × 2.2).
 */
export const BEACON_LAMP_Y = 1.92;

/**
 * The cabin's window openings in its own metres (CABIN_MODEL): x from the sills, y from the cut
 * (raw −0.249..−0.131, so 1.30..2.20 m), the face at the wall's front (raw z 0.300).
 */
export const CABIN_WINDOWS = CABIN_MODEL.sills.map((s) => ({
  x: (s.x[0] + s.x[1]) / 2,
  y: 1.75,
  z: s.z[1],
}));
