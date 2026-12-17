/** Nach einem Update fehlt der alte Code-Chunk: dann hilft nur Neuladen. */
export function isChunkLoadError(e: Error): boolean {
  return /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError/i.test(`${e.name} ${e.message}`)
}

/** WebGL nicht verfügbar (alte Grafik, Hardwarebeschleunigung aus, Remote-Desktop) */
export function isWebGLError(e: Error): boolean {
  return /WebGL|webglcontext|context lost|GPU process/i.test(`${e.name} ${e.message}`)
}
