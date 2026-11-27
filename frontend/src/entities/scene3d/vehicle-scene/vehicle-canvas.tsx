import { OrbitControls } from "@react-three/drei"
import { Canvas, useFrame } from "@react-three/fiber"
import { Suspense, useMemo, useRef } from "react"
import { motionMs, useReducedMotion } from "@/shared/motion"
import { explodeAt } from "../engine-scene/engine-motion"
import type { EnginePart } from "../engine-scene/engine-parts"
import { Studio } from "../studio/studio"
import { MAX_ELEVATION } from "./vehicle-camera"
import { type ModelSetup, VehicleModel, type VehicleShape } from "./vehicle-model"

const MS_PER_SECOND = 1000
const STILL_GHOST = 0.7
const QUARTER = Math.PI / 2
const CAMERA = [-5.6, 2.4, 5.6] as const
const FOV = 30

const FOCUS: Readonly<Record<VehicleShape, number>> = { offroad: 1.7, truck: 1.7, bus: 2.3 }

const SETUP: Readonly<Record<VehicleShape, ModelSetup>> = {
  offroad: { url: "/models/offroad.glb", turn: -QUARTER, bay: [-1.75, 0.95, 0], bayScale: 0.19 },
  truck: { url: "/models/truck.glb", turn: -QUARTER, bay: [-1.75, 0.75, 0], bayScale: 0.22 },
  bus: { url: "/models/bus.glb", turn: Math.PI, bay: [1.95, 0.42, 0], bayScale: 0.17 },
}

interface SceneProps {
  readonly shape: VehicleShape
  readonly broken: EnginePart | null
  readonly still: boolean
}

function Scene({ shape, broken, still }: SceneProps) {
  const ghost = useRef(still ? STILL_GHOST : 0)
  const timing = useMemo(() => {
    const breathe = motionMs("--dur-breathe") / MS_PER_SECOND
    const draw = motionMs("--dur-draw") / MS_PER_SECOND
    return { rest: breathe, travel: 1.5 * draw, hold: 1.5 * breathe }
  }, [])
  useFrame((state) => {
    ghost.current = still ? STILL_GHOST : explodeAt(state.clock.elapsedTime, timing)
  })
  return (
    <group>
      <VehicleModel
        setup={SETUP[shape]}
        floor={0}
        focus={FOCUS[shape]}
        ghost={ghost}
        broken={broken}
        still={still}
      />
    </group>
  )
}

interface VehicleCanvasProps {
  readonly shape: VehicleShape
  readonly broken: EnginePart | null
}

export function VehicleCanvas({ shape, broken }: VehicleCanvasProps) {
  const still = useReducedMotion()
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [...CAMERA], fov: FOV }}
      gl={{ antialias: true, alpha: true }}
      fallback={null}
    >
      <Studio floor={0} />
      <Suspense fallback={null}>
        <Scene shape={shape} broken={broken} still={still} />
      </Suspense>
      <OrbitControls
        makeDefault
        enableZoom={false}
        enablePan={false}
        autoRotate={!still}
        autoRotateSpeed={0.7}
        minPolarAngle={Math.PI / 2 - MAX_ELEVATION}
        maxPolarAngle={Math.PI / 2.1}
      />
    </Canvas>
  )
}
