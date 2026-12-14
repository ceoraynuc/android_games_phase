import { defineConfig } from 'vite';

// base './' so the bundle loads from file paths inside the Capacitor WebView.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 6000,
    assetsInlineLimit: 0,
  },
  server: { host: true },
});
