import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      workbox: {
        // Ne jamais servir l'API depuis le cache : les données médicales doivent toujours être à jour.
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      },
      manifest: {
        name: 'ClinicFlow',
        short_name: 'ClinicFlow',
        description: 'Gestion de clinique multi-postes : de l\'accueil à la caisse.',
        lang: 'fr',
        start_url: '/app',
        display: 'standalone',
        background_color: '#f8faf9',
        theme_color: '#065f46',
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
  },
});
