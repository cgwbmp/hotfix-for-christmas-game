/**
 * Self-hosted KTX2 transcoder (T-052, T-085): three's Basis files are copied into public/ so the
 * game never fetches a decoder from a CDN. The meshopt decoder needs no copy: three's
 * meshopt_decoder.module.js embeds its WASM. src/world/assets.test.ts checks the copies match.
 */
export const BASIS_SOURCE_DIR = 'node_modules/three/examples/jsm/libs/basis';
/** Must match BASIS_TRANSCODER_DIR in src/world/assetUrls.ts. */
export const BASIS_PUBLIC_DIR = 'public/decoders/basis';
export const BASIS_FILES = ['basis_transcoder.js', 'basis_transcoder.wasm'] as const;
