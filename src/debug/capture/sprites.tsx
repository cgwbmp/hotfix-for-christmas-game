import { Box3, Color, Group, Vector3, type WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Battery, EngineBody, WireTile } from '../../puzzles/engine/View';
import { BinSvg, SHAPE_PATH } from '../../puzzles/filter/View';
import { ChildIcon, GiftIcon } from '../../puzzles/gift-list/icons';
import { CheckBadge, CrossBadge } from '../../puzzles/gift-list/View';
import { ChimneySvg, CloudSvg, GoalSvg, Sleigh } from '../../puzzles/navigation/View';
import { HouseSvg, StableSvg, TreesSvg } from '../../puzzles/route/View';
import { PAD_COLORS, PadIcon } from '../../puzzles/stabilizers/View';
import { CrateSvg, EmitterSvg, MirrorSvg, SensorBody } from '../../puzzles/stealth/View';
import { SymbolSvg } from '../../puzzles/comms/View';
import { BatteryCellSvg } from '../../puzzles/weather/View';
import { assetUrl } from '../../world/assetUrls';
import { configureGLTFLoader } from '../../world/assets';
import { createPoser } from '../../world/characterRig';
import { MARY_REST } from '../../world/poses/mary';
import { PIP_REST } from '../../world/poses/pip';
import { SANTA_REST } from '../../world/poses/santa';
import { PALETTE } from '../../world/palette';
import type { Pose } from '../../world/poses/pose';
import type { SpriteDef } from './page';

/**
 * Every sprite `pnpm sprites` renders (T-059). Sizes are about twice the largest CSS size each
 * piece is shown at, so they stay crisp on 2× screens. Most are the MVP's own vector glyphs turned
 * into clay (clayFromSvg); the avatars are the shipped character models.
 */

const INK = '#1d1d1f';

/** CSS `color-mix(in srgb, a p, b)`. */
function mix(a: string, p: number, b: string): string {
  return `#${new Color(b).lerp(new Color(a), p).getHexString()}`;
}

const square = (
  id: string,
  px: number,
  svg: SpriteDef['svg'],
  extra: Partial<SpriteDef> = {},
): SpriteDef => ({ id, width: px, height: px, viewBox: [0, 0, 100, 100], svg, ...extra });

function Pad({ pad, lit }: { pad: number; lit: boolean }) {
  const color = PAD_COLORS[pad]!;
  return (
    <g>
      <circle
        cx="50"
        cy="50"
        r="45"
        fill={lit ? color : mix(color, 0.45, '#fffaf0')}
        stroke={INK}
        strokeWidth="4"
      />
      <g transform="translate(15 15) scale(0.7)">
        <PadIcon pad={pad} />
      </g>
    </g>
  );
}

/** A wire tile's clay slab: the MVP tile button's colours, edge to edge (it fills its cell). */
function TileSlab({ fill, edge }: { fill: string; edge: string }) {
  return (
    <rect x="3" y="3" width="94" height="94" rx="12" fill={fill} stroke={edge} strokeWidth="3" />
  );
}

/** A packet's shape in white clay; its colours, stripes and picture are multiplied over it. */
function PacketShape({ d }: { d: string }) {
  return <path d={d} fill="#ffffff" />;
}

/** A command block: a cream clay brick (the arrow stays vector on it). */
function Brick() {
  return (
    <rect
      x="6"
      y="6"
      width="88"
      height="88"
      rx="16"
      fill={PALETTE.cream}
      stroke={INK}
      strokeWidth="4"
    />
  );
}

/** Snowall's avatar: its face on a screen (no body; Snowall.tsx draws the same face). */
function SnowallScreen() {
  // The face of src/world/Snowall.tsx (64 × 48), centred on a 88 × 66 screen.
  return (
    <g>
      <rect
        x="6"
        y="17"
        width="88"
        height="66"
        rx="12"
        fill={PALETTE.screen}
        stroke={INK}
        strokeWidth="4"
      />
      <g transform="translate(18 26) scale(1)">
        <rect x="18" y="14" width="6" height="8" fill={PALETTE.screenGlow} />
        <rect x="40" y="14" width="6" height="8" fill={PALETTE.screenGlow} />
        <path
          d="M45.3 32.2A14 14 0 0 1 18.7 32.2"
          fill="none"
          stroke={PALETTE.screenGlow}
          strokeWidth="4"
        />
      </g>
    </g>
  );
}

/**
 * The app icon: a red hangar with its cream and gold bands (SPEC "Look") on snow. `bleed` fills
 * the whole square (iOS and Android round it themselves); otherwise it is a rounded tile.
 */
export function AppIconArt({ bleed }: { bleed: boolean }) {
  return (
    <g>
      {bleed ? (
        <rect x="0" y="0" width="100" height="100" fill={PALETTE.snow} />
      ) : (
        <rect
          x="4"
          y="4"
          width="92"
          height="92"
          rx="22"
          fill={PALETTE.snow}
          stroke={INK}
          strokeWidth="4"
        />
      )}
      <path
        d="M18 80V52a32 32 0 0 1 64 0v28z"
        fill={PALETTE.red}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M22 50h56" stroke={PALETTE.cream} strokeWidth="7" strokeLinecap="round" />
      <path d="M24 38h52" stroke={PALETTE.gold} strokeWidth="6" strokeLinecap="round" />
      <path
        d="M38 80V62a12 12 0 0 1 24 0v18z"
        fill={PALETTE.gold}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M12 80h76" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** Share of each model's height the round avatar shows, from the top (head and shoulders). */
const PORTRAIT: Record<'santa' | 'pip' | 'mary', number> = { santa: 0.48, pip: 0.5, mary: 0.42 };

const CHARACTER_REST: Record<'santa' | 'pip' | 'mary', Pose> = {
  santa: SANTA_REST,
  pip: PIP_REST,
  mary: MARY_REST,
};

/**
 * A chat avatar from a shipped character model: head and shoulders, facing the viewer, in its
 * rest pose, framed so the head fills the round avatar.
 */
function avatar(id: 'santa' | 'pip' | 'mary') {
  return async ({ renderer }: { renderer: WebGLRenderer }) => {
    const loader = new GLTFLoader();
    configureGLTFLoader(loader, renderer);
    const gltf = await loader.loadAsync(assetUrl(id));
    const model = gltf.scene;
    createPoser(model).apply(CHARACTER_REST[id]);
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const centre = box.getCenter(new Vector3());
    // Head and shoulders: the top of the model (bible: heads are about a third of the height).
    const span = (box.max.y - box.min.y) * PORTRAIT[id];
    const holder = new Group();
    holder.add(model);
    model.position.set(-centre.x, -box.max.y, -centre.z);
    holder.scale.setScalar(100 / span);
    holder.position.set(50, -3, 0);
    return holder;
  };
}

const PHONE_AVATAR_PX = 96;

export const SPRITES: readonly SpriteDef[] = [
  // Engine: a clay slab under each wire tile (the wires stay vector), the blocked tile, the ends.
  square('engine/tile', 176, <TileSlab fill="#fffaf0" edge="#c9b994" />, { shadow: false }),
  square('engine/tile-static', 176, <TileSlab fill="#e9dfc9" edge="#c9b994" />, { shadow: false }),
  square('engine/block', 176, <WireTile m={0} live={false} blocked />),
  {
    id: 'engine/battery',
    width: 106,
    height: 176,
    viewBox: [0, 0, 60, 100],
    svg: <Battery live />,
  },
  {
    id: 'engine/engine',
    width: 124,
    height: 176,
    viewBox: [0, 0, 70, 100],
    svg: <EngineBody live={false} />,
  },
  {
    id: 'engine/engine-on',
    width: 124,
    height: 176,
    viewBox: [0, 0, 70, 100],
    svg: <EngineBody live />,
  },

  // Stabilizers: four pads, each unlit and lit.
  ...[0, 1, 2, 3].flatMap((pad) => [
    square(`stabilizers/pad-${pad}`, 240, <Pad pad={pad} lit={false} />),
    square(`stabilizers/pad-${pad}-lit`, 240, <Pad pad={pad} lit />),
  ]),

  // Gift list: six children, six gifts, the yes and no badges.
  ...[0, 1, 2, 3, 4, 5].map((c) => square(`gift-list/child-${c}`, 144, <ChildIcon child={c} />)),
  ...[0, 1, 2, 3, 4, 5].map((g) => square(`gift-list/gift-${g}`, 112, <GiftIcon gift={g} />)),
  square('gift-list/yes', 64, <CheckBadge />),
  square('gift-list/no', 64, <CrossBadge />),

  // Stealth: a mirror per orientation (so the light stays upper left), crate, emitter, sensor.
  square('stealth/mirror-slash', 144, <MirrorSvg o="/" />),
  square('stealth/mirror-backslash', 144, <MirrorSvg o="\" />),
  square('stealth/crate', 144, <CrateSvg />),
  square('stealth/emitter', 144, <EmitterSvg />),
  square('stealth/sensor', 144, <SensorBody lit={false} />),
  square('stealth/sensor-lit', 144, <SensorBody lit />),

  // Route: houses (the visited check stays vector), the stable, trees.
  square('route/house', 160, <HouseSvg visited={false} />),
  square('route/house-visited', 160, <HouseSvg visited />),
  square('route/stable', 160, <StableSvg />),
  square('route/trees', 160, <TreesSvg />),

  // Filter: the three packet shapes in white clay; the bins' heart and coal.
  square('filter/square', 144, <PacketShape d={SHAPE_PATH.square} />),
  square('filter/circle', 144, <PacketShape d={SHAPE_PATH.circle} />),
  square('filter/triangle', 144, <PacketShape d={SHAPE_PATH.triangle} />),
  { id: 'filter/nice', width: 64, height: 64, viewBox: [0, 0, 24, 24], svg: <BinSvg bin="nice" /> },
  {
    id: 'filter/naughty',
    width: 64,
    height: 64,
    viewBox: [0, 0, 24, 24],
    svg: <BinSvg bin="naughty" />,
  },

  // Weather: the battery cell (plug, number and pips stay crisp on it).
  {
    id: 'weather/battery',
    width: 192,
    height: 132,
    viewBox: [0, 0, 160, 110],
    svg: <BatteryCellSvg />,
  },

  // Comms: the six symbols without their ink outline (drawn crisp on top).
  ...[0, 1, 2, 3, 4, 5].map((s) =>
    square(`comms/symbol-${s}`, 96, <SymbolSvg s={s} paint="fill" />),
  ),

  // Navigation: map pieces, a sleigh per heading, the command brick.
  square('navigation/chimney', 140, <ChimneySvg />),
  square('navigation/cloud', 140, <CloudSvg />),
  square('navigation/star', 140, <GoalSvg />),
  ...([0, 1, 2, 3] as const).map((h) =>
    square(`navigation/sleigh-${h}`, 140, <Sleigh heading={h} sprite />),
  ),
  square('navigation/block', 112, <Brick />),

  // Phone: chat avatars.
  { ...square('phone/santa', PHONE_AVATAR_PX, undefined), shadow: false, build: avatar('santa') },
  { ...square('phone/pip', PHONE_AVATAR_PX, undefined), shadow: false, build: avatar('pip') },
  { ...square('phone/mary', PHONE_AVATAR_PX, undefined), shadow: false, build: avatar('mary') },
  square('phone/snowall', PHONE_AVATAR_PX, <SnowallScreen />, { shadow: false }),

  // App icons (PNG, public/icons/).
  square('icons/icon-512', 512, <AppIconArt bleed />, { format: 'png' }),
  square('icons/icon-192', 192, <AppIconArt bleed />, { format: 'png' }),
  square('icons/apple-touch-icon', 180, <AppIconArt bleed />, { format: 'png' }),
  square('icons/favicon-32', 32, <AppIconArt bleed={false} />, { format: 'png' }),

  // The link preview's title art (`pnpm og` composites it over the forest; not shipped alone).
  square('og/emblem', 300, <AppIconArt bleed={false} />, { format: 'png', tool: 'og' }),
];
