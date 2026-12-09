import { ContactShadows } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { RoomSettings } from '../../store/useRackStore'
import { DEFAULT_ROOM_ASPECT, DEFAULT_ROOM_IMAGE } from '../../store/useRackStore'
import type { RackModelProps } from './RackModel'
import { RackModel } from './RackModel'
import { rackDimensions } from './geometry'

/** Vertikaler Öffnungswinkel der Kamera; passt zu üblichen Weitwinkel-Raumfotos. */
const FOV = 48
const TAN = Math.tan(((FOV / 2) * Math.PI) / 180)

/**
 * Foto füllt die Ansicht (wie object-fit: cover). Der Ausschnitt wird so verschoben,
 * dass der Fußpunkt des Schranks möglichst mittig sichtbar bleibt.
 */
function useStage(aspect: number, anchorX: number, anchorY: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const { width, height } = el.getBoundingClientRect()
      setBox({ w: width, h: height })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const w = Math.max(box.w, box.h * aspect)
  const h = w / aspect
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
  const left = clamp(box.w / 2 - anchorX * w, box.w - w, 0)
  // senkrecht: Schrank (über dem Fußpunkt) im oberen Bereich halten
  const top = clamp(box.h * 0.72 - anchorY * h, box.h - h, 0)
  return { ref, stage: { w, h, left, top } }
}

/** Weltposition eines Bildpunkts (u, v in 0..1) bei gegebener Entfernung vor der Kamera. */
function roomPlacement(room: Pick<RoomSettings, 'x' | 'y' | 'sizePerM'>, aspect: number) {
  const d = 1 / (2 * Math.max(0.02, room.sizePerM) * TAN)
  return {
    distance: d,
    position: [(room.x * 2 - 1) * d * TAN * aspect, (1 - room.y * 2) * d * TAN, -d] as [number, number, number],
  }
}

export function RoomScene({ room, ...props }: RackModelProps & { room: RoomSettings }) {
  const aspect = room.imageUrl ? room.imageAspect : DEFAULT_ROOM_ASPECT
  const { ref, stage } = useStage(aspect, room.x, room.y)
  const { position } = roomPlacement(room, aspect)
  const { W, D } = rackDimensions(props.rack)
  const rot = (room.rotationDeg * Math.PI) / 180
  return (
    <div className="room-wrap" ref={ref}>
      <div className="room-stage" style={{ width: stage.w, height: stage.h, left: stage.left, top: stage.top }}>
        <img className="room-photo" src={room.imageUrl ?? DEFAULT_ROOM_IMAGE} alt="Raumfoto als Hintergrund" draggable={false} />
        {stage.w > 0 && (
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0, 0, 0], fov: FOV, near: 0.05, far: 200 }}
            gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
            onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
            fallback={<div className="canvas-fallback">WebGL wird von diesem Browser nicht unterstützt.</div>}
          >
            {/* warmes Raumlicht wie auf dem Foto, Hauptlicht von den Fenstern */}
            <hemisphereLight args={['#fff1e0', '#5a4a3a', 1.3]} />
            <ambientLight intensity={0.5} color="#ffe9d2" />
            <directionalLight position={[position[0] + 4, position[1] + 3, position[2] + 2]} intensity={2.2} color="#ffd9b0" castShadow shadow-mapSize={[1024, 1024]} />
            <directionalLight position={[position[0] - 2, position[1] + 2, position[2] + 3]} intensity={0.8} color="#ffffff" />
            {/* Aufhellung aus Kamerarichtung, damit dunkle Seitenwände nicht absaufen */}
            <directionalLight position={[-position[0] * 0.3, 1.5 - position[1] * 0.3, -position[2] * 0.3]} intensity={1.1} color="#ffe2c4" />
            <group position={position} rotation={[0, rot, 0]}>
              <RackModel {...props} />
              <ContactShadows position={[0, 0.002, 0]} opacity={0.6} scale={Math.max(W, D) * 2.4} blur={2.2} far={1.5} color="#2a1e14" />
            </group>
          </Canvas>
        )}
      </div>
    </div>
  )
}
