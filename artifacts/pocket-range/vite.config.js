// Vite is used only as dev server / static bundler. No framework plugins.
import path from 'node:path';
import { defineConfig } from 'vite';
import { pocketRangePwa } from './build/pwa.js';

const port = Number(process.env.PORT);
if (!port || Number.isNaN(port)) throw new Error('PORT environment variable is required.');
const basePath = process.env.BASE_PATH;
if (!basePath) throw new Error('BASE_PATH environment variable is required.');

export default defineConfig({
  base: basePath,
  root: path.resolve(import.meta.dirname),
  plugins: [pocketRangePwa()],
  build: { outDir: path.resolve(import.meta.dirname, 'dist/public'), emptyOutDir: true },
  server: { port, strictPort: true, host: '0.0.0.0', allowedHosts: true, fs: { strict: true } },
  preview: { port, host: '0.0.0.0', allowedHosts: true },
});
