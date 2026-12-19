/// <reference types="vite/client" />

/** Version aus package.json, beim Build eingesetzt (vite.config.ts) */
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Nur für Screenshot-Builds: Kamera im Raum per window.__rmCam steuerbar */
  readonly VITE_DEBUG_CAM?: string
}
