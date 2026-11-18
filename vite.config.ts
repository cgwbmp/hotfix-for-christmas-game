import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH lets forks deploy under their own GitHub Pages sub-path (T-002).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  // Pre-bundle deps that are first reached through lazy imports, so the dev server
  // does not re-optimize mid-load and briefly serve two React copies.
  optimizeDeps: {
    include: ['zustand', 'zustand/vanilla', 'react', 'react-dom/client'],
  },
  build: {
    target: 'es2022',
  },
});
