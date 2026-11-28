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
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        // Le « shell » de l'application est précaché : elle s'ouvre même sans Internet.
        globPatterns: ['**/*.{js,css,html,svg,woff2,png}'],
        globIgnores: ['**/screenshot-*.png'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Lecture hors connexion : les dernières données consultées restent visibles.
            // Le cache est vidé à la déconnexion (voir AuthContext) pour ne rien laisser sur un appareil partagé.
            urlPattern: ({ url, request }) => request.method === 'GET'
              && /^\/api\/(patients|catalog|invoices|appointments|stats|clinic|treatments)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'cf-api-cache',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/images/'),
            handler: 'CacheFirst',
            options: { cacheName: 'cf-images', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
      },
      manifest: {
        id: '/app',
        name: 'ClinicFlow : gestion de clinique',
        short_name: 'ClinicFlow',
        description: "Gérez votre clinique de l'accueil à la caisse : patients, consultations, pharmacie, caisse, hospitalisation.",
        lang: 'fr',
        dir: 'ltr',
        start_url: '/app',
        scope: '/',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
        orientation: 'any',
        background_color: '#f7faf8',
        theme_color: '#065f46',
        categories: ['medical', 'business', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        screenshots: [
          { src: '/icons/screenshot-wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide', label: "Tableau de bord d'administration" },
          { src: '/icons/screenshot-narrow.png', sizes: '540x960', type: 'image/png', form_factor: 'narrow', label: 'ClinicFlow sur téléphone' },
        ],
        shortcuts: [
          { name: 'Ouvrir mon poste', short_name: 'Poste', url: '/app', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Essayer la démo', short_name: 'Démo', url: '/demo', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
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
