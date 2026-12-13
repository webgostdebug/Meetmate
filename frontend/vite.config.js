import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// In development, requests to /api are forwarded to the Express backend.
// The browser then thinks the API is on the same site, so login cookies "just work".
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'MeetMate',
        short_name: 'MeetMate',
        description: 'Less chatting. More meeting.',
        start_url: '/app',
        display: 'standalone',
        background_color: '#FAF7F2',
        theme_color: '#0F766E',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api/], // never serve the cached page for API calls
      },
    }),
  ],
  server: {
    proxy: {
      '/api': { target: process.env.VITE_BACKEND_URL || 'http://localhost:5000', changeOrigin: false },
    },
  },
})
