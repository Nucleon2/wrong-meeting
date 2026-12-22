import { defineConfig } from 'vite';
// Several dev servers can run side by side, so each port keeps its own dependency cache.
const i = process.argv.indexOf('--port');
const port = i > 0 ? process.argv[i + 1] : 'main';
export default defineConfig({
  cacheDir: `node_modules/.vite-${port}`,
  build: { target: 'es2022', chunkSizeWarningLimit: 2500 },
  server: { host: '127.0.0.1', hmr: false, watch: { ignored: ['**/art/**', '**/shots/**', '**/docs/**', '**/video/**'] } },
});
