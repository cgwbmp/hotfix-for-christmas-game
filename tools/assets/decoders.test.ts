import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASIS_TRANSCODER_DIR } from '../../src/world/assetUrls';
import { BASIS_FILES, BASIS_PUBLIC_DIR, BASIS_SOURCE_DIR } from './decoders';

describe('self-hosted decoders (T-085)', () => {
  it('copies the transcoder to where the app loads it from', () => {
    expect(`${BASIS_PUBLIC_DIR}/`).toBe(`public/${BASIS_TRANSCODER_DIR}`);
  });

  it('ships the transcoder identical to three’s copy', () => {
    for (const file of BASIS_FILES) {
      const shipped = readFileSync(join(BASIS_PUBLIC_DIR, file));
      const three = readFileSync(join(BASIS_SOURCE_DIR, file));
      expect(shipped.equals(three), `${file} is stale: rerun pnpm assets`).toBe(true);
    }
  });

  it('uses a meshopt decoder that embeds its WASM and fetches nothing', () => {
    const src = readFileSync(
      'node_modules/three/examples/jsm/libs/meshopt_decoder.module.js',
      'utf8',
    );
    expect(src).not.toMatch(/\bfetch\(|https?:\/\//);
  });
});
