import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const webDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(webDir, '..');

export default defineConfig({
  root: webDir,
  base: './',
  publicDir: path.resolve(webDir, 'public'),
  build: {
    outDir: path.resolve(webDir, 'dist'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
  preview: {
    port: 4173,
  },
});
