import { useGLTF } from '@react-three/drei'
import type { ReactNode } from 'react'
import { Component, Suspense, useMemo } from 'react'
import * as THREE from 'three'

/** Fängt Ladefehler eines 3D-Modells ab und zeigt stattdessen den Ersatzkörper */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function Model({ url, size, highlight }: { url: string; size: [number, number, number]; highlight?: string }) {
  // Kein Draco: Modelle sollen offline (Mac-App) ohne externen Decoder laden
  const { scene } = useGLTF(url, false)
  const object = useMemo(() => {
    const clone = scene.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const dim = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    // gleichmäßig skalieren, sodass das Modell in Breite × Höhe × Tiefe des Geräts passt
    const s = Math.min(size[0] / (dim.x || 1), size[1] / (dim.y || 1), size[2] / (dim.z || 1))
    clone.position.set(-center.x * s, -center.y * s, -center.z * s)
    clone.scale.setScalar(s)
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh
        mesh.castShadow = true
        if (highlight) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone()
          if ('emissive' in mat) {
            mat.emissive = new THREE.Color(highlight)
            mat.emissiveIntensity = 0.25
          }
          mesh.material = mat
        }
      }
    })
    const g = new THREE.Group()
    g.add(clone)
    return g
  }, [scene, size, highlight])
  return <primitive object={object} />
}

/** Importiertes glTF/GLB-Modell, eingepasst in die Gerätemaße; bei Fehlern der Ersatzkörper */
export function ImportedModel({ url, size, fallback, highlight }: { url: string; size: [number, number, number]; fallback: ReactNode; highlight?: string }) {
  return (
    <ModelBoundary key={url} fallback={fallback}>
      <Suspense fallback={fallback}>
        <Model url={url} size={size} highlight={highlight} />
      </Suspense>
    </ModelBoundary>
  )
}
