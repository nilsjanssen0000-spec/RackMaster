import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

/**
 * Content-Security-Policy für den Produktionsbuild (Web und Electron).
 * Nur eigene Skripte; Bilder/3D-Modelle dürfen als data:/blob: oder per https geladen werden
 * (eigene Komponenten). 'wasm-unsafe-eval' braucht der Meshopt-Decoder für GLB-Modelle.
 * Im Dev-Server nicht aktiv, weil Vite dort ein Inline-Skript für Hot Reload einfügt.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function cspPlugin(): Plugin {
  return {
    name: 'rackmaster-csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative Pfade, damit die gebaute App auch unter file:// (Electron) lädt
  base: './',
  plugins: [react(), cspPlugin()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // Der 3D-Chunk (three.js) wird per lazy() nur in den 3D-Ansichten geladen und ist naturgemäß groß.
    chunkSizeWarningLimit: 700,
  },
})
