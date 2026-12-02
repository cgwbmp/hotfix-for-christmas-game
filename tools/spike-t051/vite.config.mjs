// Throwaway T-051 spike server. Root is this scratch folder; the project's src and
// node_modules are reached through an alias and a node_modules symlink.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '../..');

export default defineConfig({
  root: HERE,
  cacheDir: path.join(HERE, '.vite-cache'),
  plugins: [react()],
  define: { __ASSET_ROOT__: JSON.stringify('/@fs' + path.join(PROJECT, 'assets-src/meshy')) },
  resolve: { alias: { '@src': path.join(PROJECT, 'src') } },
  server: { port: 5791, strictPort: true, host: '127.0.0.1', fs: { allow: [HERE, PROJECT] } },
  optimizeDeps: { include: ['three', 'react', 'react-dom/client', 'zustand', 'zustand/vanilla', '@react-three/fiber'] },
});
