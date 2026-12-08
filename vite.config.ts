import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative Pfade, damit die gebaute App auch unter file:// (Electron) lädt
  base: './',
  plugins: [react()],
  build: {
    // Der 3D-Chunk (three.js) wird per lazy() nur im Rack Designer geladen und ist naturgemäß groß.
    chunkSizeWarningLimit: 1100,
  },
})
