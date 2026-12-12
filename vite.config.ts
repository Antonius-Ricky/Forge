// Types only: importing vitest/config at runtime made test runs fail with "failed to find the runner".
/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Inlined assets become data: URLs, which the Content Security Policy blocks for fonts.
  build: { assetsInlineLimit: 0 },
  test: {
    // With this cache on, the first test run after an edit sometimes failed to start.
    fsModuleCache: false,
  },
  // The tests are plain TypeScript and need neither Svelte nor the service worker.
  plugins: process.env.VITEST ? [] : [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['anvil.svg', 'icons/icon-180.png'],
      manifest: {
        name: 'Forge',
        short_name: 'Forge',
        description: 'Personal gym dashboard',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#11100E',
        theme_color: '#11100E',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        // Firebase sign-in pages live under /__/ and must not be answered with index.html.
        navigateFallbackDenylist: [/^\/__\//],
        // Exercise photos (5 MB in all) are kept after the first view instead of all at install.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/exercises/'),
            handler: 'CacheFirst',
            options: { cacheName: 'exercise-photos', expiration: { maxEntries: 120 } },
          },
        ],
      },
    }),
  ],
});
