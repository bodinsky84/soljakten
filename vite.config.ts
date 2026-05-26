import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      // Maps-nyckeln måste vara HTTP-referer-begränsad i Google Cloud Console.
      'process.env.GOOGLE_MAPS_PLATFORM_KEY': JSON.stringify(env.GOOGLE_MAPS_PLATFORM_KEY || ''),
      'process.env.GOOGLE_CLIENT_ID': JSON.stringify(env.GOOGLE_CLIENT_ID || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      chunkSizeWarningLimit: 1000,
      sourcemap: false,
      rollupOptions: {
        output: {
          // Vendor-split: håller initial app-chunk liten genom att paketera
          // tunga 3rd-party-libs separat. Browsern kan parallell-ladda och
          // cachen invaliderar bara appens egen kod vid release.
          manualChunks: {
            'vendor-leaflet': ['leaflet', 'react-leaflet', 'react-leaflet-cluster', '@googlemaps/markerclusterer'],
            'vendor-charts':  ['recharts'],
            'vendor-motion':  ['motion'],
            'vendor-icons':   ['lucide-react'],
          },
        },
      },
    },
  };
});
