import { OrbitControls } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import { useReducedMotion } from "@/shared/motion"
import { Studio } from "../studio/studio"
import { EngineCore } from "./engine-core"
import { EngineDrive } from "./engine-drive"
import type { EnginePart } from "./engine-parts"
import { Stage } from "./engine-stage"

const CAMERA = { position: [10.8, 6.4, 13.1] as const, fov: 30 }

interface EngineCanvasProps {
  readonly broken: EnginePart | null
  readonly className?: string | undefined
}

export function EngineCanvas({ broken, className }: EngineCanvasProps) {
  const still = useReducedMotion()
  return (
    <Canvas
      className={className}
      dpr={[1, 2]}
      camera={{ position: [...CAMERA.position], fov: CAMERA.fov }}
      gl={{ antialias: true, alpha: true }}
      fallback={null}
    >
      <Studio floor={-1.55} />
      <Stage broken={broken} still={still}>
        <group position={[-0.5, 0.15, 0]}>
          <EngineCore />
          <EngineDrive />
        </group>
      </Stage>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate={!still}
        autoRotateSpeed={0.9}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.05}
      />
    </Canvas>
  )
}
