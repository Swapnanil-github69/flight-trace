import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, normalizePath } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const localCesiumPath = path.resolve(currentDir, 'node_modules/cesium/Build/Cesium');
const hoistedCesiumPath = path.resolve(currentDir, '../node_modules/cesium/Build/Cesium');
const cesiumSource = normalizePath(
  fs.existsSync(localCesiumPath) ? localCesiumPath : hoistedCesiumPath,
);
const cesiumBaseUrl = 'cesiumStatic';

export default defineConfig({
  // Read VITE_* variables from the monorepo root .env so server and client share one file.
  // Explicit envPrefix guarantees non-VITE_ secrets (e.g. OPENSKY_*, DATABASE_URL) are never bundled.
  envDir: path.resolve(currentDir, '..'),
  envPrefix: 'VITE_',
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        { src: `${cesiumSource}/ThirdParty`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Workers`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Assets`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Widgets`, dest: cesiumBaseUrl },
      ],
    }),
  ],
  define: {
    CESIUM_BASE_URL: JSON.stringify(`/${cesiumBaseUrl}`),
  },
  resolve: {
    alias: {
      '@': path.resolve(currentDir, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/cesium')) {
            return 'cesium';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'icons';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
    },
  },
});
