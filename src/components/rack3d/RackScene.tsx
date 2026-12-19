import { ContactShadows, Grid, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import type { RackModelProps } from './RackModel'
import { rackDimensions } from './geometry'
import { RackModel } from './RackModel'

export function RackScene(props: RackModelProps) {
  const { H, D, lift } = rackDimensions(props.rack)
  const centerY = lift + H / 2
  const dist = Math.max(2.2, H * 1.6 + D)
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [dist * 0.55, centerY + H * 0.25, dist * 0.85], fov: 40, near: 0.05, far: 50 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      fallback={<div className="canvas-fallback">WebGL wird von diesem Browser nicht unterstützt.</div>}
    >
      <color attach="background" args={['#14171c']} />
      <hemisphereLight args={['#eef2ff', '#3a3530', 1.4]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[0.5, 1.4, 3]} intensity={1.4} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-2} shadow-camera-right={2} shadow-camera-top={3} shadow-camera-bottom={-1} />
      <directionalLight position={[-3, 2, -2]} intensity={0.9} />
      <RackModel {...props} />
      <Grid position={[0, 0.0005, 0]} args={[10, 10]} cellSize={0.1} cellThickness={0.6} sectionSize={0.6} sectionThickness={1} cellColor="#262a31" sectionColor="#363c46" fadeDistance={8} infiniteGrid />
      <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={4} blur={2.4} far={2} />
      <OrbitControls makeDefault target={[0, centerY, 0]} minDistance={0.6} maxDistance={8} maxPolarAngle={Math.PI / 2 - 0.02} enableDamping />
    </Canvas>
  )
}
