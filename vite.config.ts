import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Configuración PWA mínima; manifest, íconos y splash definitivos en Fase 6
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '+Viajes',
        short_name: '+Viajes',
        description: 'Registro de viajes, TAG, kilómetros y combustible de la flota',
        lang: 'es-CL',
        theme_color: '#16171B',
        background_color: '#E9EAEE',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Solo subsets latinos de las fuentes locales
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    rolldownOptions: {
      output: {
        // Separa dependencias en chunks cacheables (evita el aviso de chunk > 500 kB)
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|react-router|scheduler)\// },
            { name: 'graficos', test: /node_modules\/(recharts|d3-[^/]+|victory-vendor|es-toolkit|immer|@reduxjs|redux|reselect)\// },
            { name: 'datos', test: /node_modules\/(dexie|dexie-react-hooks|zod|zustand|@tanstack)\// },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/pruebas/setup.ts'],
    css: false,
    // Las pruebas nunca usan las claves reales del .env
    env: { VITE_GOOGLE_MAPS_API_KEY: '', VITE_GEOAPIFY_API_KEY: '' },
  },
})
