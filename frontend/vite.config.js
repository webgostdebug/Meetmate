import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// In development, requests to /api are forwarded to the Express backend.
// The browser then thinks the API is on the same site, so login cookies "just work".
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': { target: process.env.VITE_BACKEND_URL || 'http://localhost:5000', changeOrigin: false },
    },
  },
})
