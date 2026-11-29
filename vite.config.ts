/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import paquet from './package.json' with { type: 'json' };

// Chemin de publication. « / » en local ; pour GitHub Pages, définir AQ_BASE
// (exemple : AQ_BASE=/atelier-qualite/) avant « npm run build ».
const base = process.env.AQ_BASE ?? '/';

const manifeste = {
  name: 'Atelier Qualité',
  short_name: 'Atelier Qualité',
  description: 'Contrôle qualité des tableaux électriques, hors ligne.',
  lang: 'fr',
  start_url: '.',
  scope: '.',
  display: 'standalone' as const,
  orientation: 'portrait' as const,
  background_color: '#f7f4eb',
  theme_color: '#2f704d',
  icons: [
    { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
    {
      src: 'icones/icone-masquable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
  // Fait apparaître l'application dans « Partager » d'Android (application
  // installée) pour recevoir une sauvegarde. Voir public/partage-cible.js.
  share_target: {
    action: 'recevoir-sauvegarde',
    method: 'POST' as const,
    enctype: 'multipart/form-data',
    params: {
      files: [{
        name: 'sauvegarde',
        accept: ['application/octet-stream', '.aqsauvegarde'],
      }],
    },
  },
};

export default defineConfig({
  base,
  define: {
    __VERSION_APPLICATION__: JSON.stringify(paquet.version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icones/*.png', 'icones/*.svg'],
      manifest: manifeste,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ttf,webmanifest}'],
        navigateFallback: 'index.html',
        // Réception d'une sauvegarde partagée (doit passer avant le reste).
        importScripts: ['partage-cible.js'],
        // Aucune requête vers un autre site : l'application n'en fait pas.
        runtimeCaching: [],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
