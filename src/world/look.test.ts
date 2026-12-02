import { ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';
import { SUN_POSITION } from './forestDressing';
import { CLAY_HOOKS, clayChunks } from './look';

describe('clay shading (T-057)', () => {
  const chunks = {
    lights_physical_pars_fragment: ShaderChunk.lights_physical_pars_fragment,
    lights_fragment_end: ShaderChunk.lights_fragment_end,
    tonemapping_fragment: ShaderChunk.tonemapping_fragment,
  };

  it("finds each hook exactly once in the installed three's chunks", () => {
    const count = (s: string, find: string) => s.split(find).length - 1;
    expect(count(chunks.lights_physical_pars_fragment, CLAY_HOOKS.directDiffuse)).toBe(1);
    expect(count(chunks.lights_fragment_end, CLAY_HOOKS.lightsEnd)).toBe(1);
    expect(count(chunks.tonemapping_fragment, CLAY_HOOKS.toneMapping)).toBe(1);
  });

  it('adds wrap, rim and grade, and keeps what it hooks onto', () => {
    const out = clayChunks(chunks);
    expect(out.lights_physical_pars_fragment).toContain('clayWrap');
    expect(out.lights_physical_pars_fragment).not.toContain(CLAY_HOOKS.directDiffuse);
    // The rim and grade go after the lines they hook onto, which stay.
    expect(out.lights_fragment_end).toContain(CLAY_HOOKS.lightsEnd);
    expect(out.lights_fragment_end).toContain('clayRim');
    expect(out.tonemapping_fragment).toContain(CLAY_HOOKS.toneMapping);
    expect(out.tonemapping_fragment.indexOf(CLAY_HOOKS.toneMapping)).toBeLessThan(
      out.tonemapping_fragment.indexOf('mix('),
    );
  });

  it('fails loudly when three changes a hooked line', () => {
    expect(() => clayChunks({ ...chunks, tonemapping_fragment: '' })).toThrow(/toneMapping/);
    expect(() => clayChunks(clayChunks(chunks))).toThrow(/directDiffuse/);
  });
});

describe('dusk sun (ADR 0023)', () => {
  it('stays high enough that the clay scatter band never tints flat snow', () => {
    // The warm scatter tint applies where N·L < 1/3 (\`1.0 - clayNL * 3.0\` in clayChunks); flat
    // ground has N·L = sin(elevation), so a lower sun would turn the lit snow orange.
    const [x, y, z] = SUN_POSITION;
    expect(y / Math.hypot(x, y, z)).toBeGreaterThan(1 / 3);
  });
});
