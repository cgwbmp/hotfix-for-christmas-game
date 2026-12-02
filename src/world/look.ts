import { ACESFilmicToneMapping, ShaderChunk } from 'three';

/**
 * The lit clay look (T-057, ADR 0013), with no post-processing pass (owner, 2026-11-20: the JS
 * budget has no room for a post library). It comes from the renderer's tone mapping, the lights in
 * src/world/Scene.tsx, and one small edit of three's shared shader chunks, so every lit material
 * (Meshy GLBs and code-built clay alike) gets the same treatment without per-material plumbing:
 *
 * - wrap lighting: the sun's diffuse light reaches a little past the terminator, warmed there, as
 *   light scatters a few millimetres into soft clay;
 * - a soft rim: surfaces turning away from the eye pick up a little of their own colour from the
 *   cool sky, so round shapes separate from the snow without a hard rim light (bible: "no hard rim");
 * - a gentle grade after tone mapping: a little less saturation and a touch of warmth. ACES pushes
 *   saturated dark paint (the festive red, the evergreen) past the bible's tokens; the grade brings
 *   the rendered red back to about #c8322b (measured: 193,31,35 on a lit hangar, was 194,9,21).
 *
 * Fragment-only: instancing, skinning and the shadow pass are untouched.
 */

/**
 * ACES, chosen over AgX by comparing stills (docs/art/t057/, ADR 0013): AgX washed the festive red
 * out to salmon-orange at any exposure that kept the snow white; ACES keeps it the reference's red.
 */
export const TONE_MAPPING = ACESFilmicToneMapping;
export const EXPOSURE = 1.2;

/**
 * The forest's light (src/world/Scene.tsx): a cosy winter dusk (owner, 2026-12-01; ADR 0023). A low
 * golden-rose sun from the upper left (SUN_POSITION) and a cool blue-violet sky fill, so the lit
 * snow is warm and the shadows lavender. The world is darker through the lights (the low sun gives
 * flat ground less light, and the coloured sun and sky less than white), not the exposure, so the
 * tone-mapped lamps (the cabin's room, Santa's lamplight) keep their brightness and read brighter
 * against the world; the additive halos gain the same way.
 */
export const LIGHTS = {
  sun: { color: '#ffd690', intensity: 2.4 },
  sky: { color: '#9aa6dc', ground: '#e8c7b0', intensity: 1 },
  /** Seen only where nothing is drawn: a dusk mauve rather than the daylight sky. */
  background: '#b9adc4',
  /** PCF sample spread in shadow-map texels: wide, soft edges like the reference's studio light. */
  shadowRadius: 4,
  /** Shadows lighten towards the sky fill rather than going black. */
  shadowIntensity: 0.8,
} as const;

/**
 * The daylight studio set of T-057 (ADR 0013), kept for the clay sprites (src/debug/capture/): the
 * puzzle pieces and avatars sit on opaque UI cards, not in the forest, so the dusk does not reach
 * them and a new `pnpm sprites` run renders them as approved.
 */
export const STUDIO_LIGHTS = {
  sun: { color: '#fff0dc', intensity: 2.2 },
  sky: { color: '#d9e6f5', ground: '#efe4d0', intensity: 1 },
  shadowRadius: 4,
  shadowIntensity: 0.8,
} as const;

/** Clay terms, as GLSL literals. */
export const CLAY = {
  /** How far (in N·L) the sun's diffuse light wraps past the terminator. */
  wrap: '0.35',
  /** Tint of the wrapped band: warm, as light scattered inside clay. */
  scatter: 'vec3( 1.0, 0.82, 0.7 )',
  /** Rim: strength and the sky tint it takes. */
  rim: '0.22',
  rimTint: 'vec3( 0.86, 0.93, 1.0 )',
  saturation: '0.92',
  warmth: 'vec3( 1.0, 0.995, 0.985 )',
} as const;

/** The exact lines of three's chunks the clay terms replace (checked by look.test.ts). */
export const CLAY_HOOKS = {
  directDiffuse: 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
  lightsEnd:
    'RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
  toneMapping: 'gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );',
} as const;

type Chunks = Record<
  'lights_physical_pars_fragment' | 'lights_fragment_end' | 'tonemapping_fragment',
  string
>;

function replaceOnce(source: string, find: string, replacement: string, name: string): string {
  const at = source.indexOf(find);
  if (at < 0 || source.indexOf(find, at + 1) >= 0)
    throw new Error(`look: "${name}" hook not found exactly once in three's shader chunk`);
  return source.slice(0, at) + replacement + source.slice(at + find.length);
}

/** The three chunks with the clay terms in. Pure, so the hooks can be unit-tested. */
export function clayChunks(chunks: Chunks): Chunks {
  const directDiffuse = `
	float clayNL = dot( geometryNormal, directLight.direction );
	float clayWrap = saturate( ( clayNL + ${CLAY.wrap} ) / ( 1.0 + ${CLAY.wrap} ) );
	vec3 clayScatter = mix( vec3( 1.0 ), ${CLAY.scatter}, saturate( 1.0 - clayNL * 3.0 ) );
	reflectedLight.directDiffuse += clayWrap * clayScatter * directLight.color * diffuseBRDF * ( 1.0 - F );`;
  const rim = `${CLAY_HOOKS.lightsEnd}
	#if defined( STANDARD )
		float clayRim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.0 );
		reflectedLight.indirectDiffuse += clayRim * ${CLAY.rim} * ${CLAY.rimTint} * material.diffuseContribution;
	#endif`;
  const grade = `${CLAY_HOOKS.toneMapping}
	gl_FragColor.rgb = mix( vec3( dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), gl_FragColor.rgb, ${CLAY.saturation} ) * ${CLAY.warmth};`;
  return {
    lights_physical_pars_fragment: replaceOnce(
      chunks.lights_physical_pars_fragment,
      CLAY_HOOKS.directDiffuse,
      directDiffuse,
      'directDiffuse',
    ),
    lights_fragment_end: replaceOnce(
      chunks.lights_fragment_end,
      CLAY_HOOKS.lightsEnd,
      rim,
      'lightsEnd',
    ),
    tonemapping_fragment: replaceOnce(
      chunks.tonemapping_fragment,
      CLAY_HOOKS.toneMapping,
      grade,
      'toneMapping',
    ),
  };
}

let installed = false;

/** Patches three's shared chunks once, before the first shader compiles. */
export function installClayShading(): void {
  if (installed) return;
  installed = true;
  Object.assign(ShaderChunk, clayChunks(ShaderChunk));
}
