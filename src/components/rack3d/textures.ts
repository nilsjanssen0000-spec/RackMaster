import * as THREE from 'three'
import type { HardwareModel } from '../../domain/types'

import { drawFace } from './faceDesign'

const PX_PER_U = 64

const cache = new Map<string, THREE.CanvasTexture>()

function finish(canvas: HTMLCanvasElement, key: string): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}




function faceKey(hw: HardwareModel): string {
  return `face2:${hw.id}:${hw.heightU}:${hw.color}:${hw.networkPorts}:${hw.type}:${hw.model}:${hw.manufacturer}:${JSON.stringify(hw.face ?? {})}`
}

function buildFace(hw: HardwareModel): { color: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const key = faceKey(hw)
  const c = cache.get(key + ':c')
  const g = cache.get(key + ':g')
  if (c && g) return { color: c, glow: g }
  const canvases = drawFace(hw)
  return { color: finish(canvases.color, key + ':c'), glow: finish(canvases.glow, key + ':g') }
}

/** Frontblende eines Geräts, prozedural gezeichnet je nach Gerätetyp (faceDesign.ts). */
export function faceTexture(hw: HardwareModel): THREE.CanvasTexture {
  return buildFace(hw).color
}

/** Leuchtende Teile der Frontblende (LEDs, Displays) als Emissive-Map. */
export function faceGlowTexture(hw: HardwareModel): THREE.CanvasTexture {
  return buildFace(hw).glow
}

/** Frontansicht als Bild-URL (für Vorschaukarten in der Bibliothek). */
const thumbCache = new Map<string, string>()
export function faceThumbnail(hw: HardwareModel): string {
  const key = faceKey(hw)
  const hit = thumbCache.get(key)
  if (hit) return hit
  const url = drawFace(hw).color.toDataURL('image/png')
  thumbCache.set(key, url)
  return url
}

export function railTexture(heightU: number): THREE.CanvasTexture {
  const key = `rail:${heightU}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = PX_PER_U * heightU
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#23262b'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#050607'
  for (let u = 0; u < heightU; u++) {
    for (const f of [0.18, 0.5, 0.82]) {
      const y = u * PX_PER_U + PX_PER_U * f
      ctx.fillRect(10, y - 4, 12, 8)
    }
    ctx.fillStyle = '#3a3f47'
    ctx.fillRect(0, u * PX_PER_U, 32, 1)
    ctx.fillStyle = '#050607'
  }
  const tex = finish(canvas, key)
  tex.flipY = true
  return tex
}

/** U-Nummerierung neben der Schiene (U1 unten). */
export function uLabelTexture(heightU: number): THREE.CanvasTexture {
  const key = `ulabel:${heightU}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = PX_PER_U * heightU
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#c9ced6'
  ctx.font = '600 34px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let u = 1; u <= heightU; u++) {
    const y = canvas.height - (u - 0.5) * PX_PER_U
    ctx.fillText(String(u), 32, y, 60)
  }
  return finish(canvas, key)
}

/** Alpha-Maske einer perforierten Tür (weiß = Blech, schwarz = Loch). */
export function perforationTexture(): THREE.CanvasTexture {
  const key = 'perf'
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillStyle = '#000000'
  for (const [x, y] of [[16, 16], [48, 16], [32, 48], [0, 48], [64, 48]]) {
    ctx.beginPath()
    ctx.moveTo(x, y - 11)
    ctx.lineTo(x + 11, y)
    ctx.lineTo(x, y + 11)
    ctx.lineTo(x - 11, y)
    ctx.closePath()
    ctx.fill()
  }
  const tex = finish(canvas, key)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}
