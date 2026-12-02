import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * KTX2Loader's default transcoder path is `new URL('../libs/basis/…', import.meta.url)`, which
 * Vite turns into a second, hashed copy of the Basis transcoder in dist/assets (14.7 KB gzip of JS
 * plus 527 KB of WASM). The game always loads its own copy from public/decoders/basis/ (T-052,
 * src/world/assetUrls.ts), so mark those URLs `@vite-ignore`: they stay as unused strings. Vite has
 * no config option for this; the comment is its only per-call opt-out.
 */
function selfHostedBasisTranscoder(): Plugin {
  return {
    name: 'self-hosted-basis-transcoder',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/three/examples/jsm/loaders/KTX2Loader.js')) return null;
      const out = code.replaceAll(
        "new URL( '../libs/basis/",
        "new URL( /* @vite-ignore */ '../libs/basis/",
      );
      // A three.js update that rewrites these lines must not silently bring the copy back.
      if (out === code) this.error('KTX2Loader transcoder URLs not found: update this plugin');
      return out;
    },
  };
}

// BASE_PATH lets forks deploy under their own GitHub Pages sub-path (T-002).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), selfHostedBasisTranscoder()],
  // Pre-bundle deps that are first reached through lazy imports, so the dev server
  // does not re-optimize mid-load and briefly serve two React copies.
  optimizeDeps: {
    include: ['zustand', 'zustand/vanilla', 'react', 'react-dom/client'],
  },
  build: {
    target: 'es2022',
  },
});
