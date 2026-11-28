import { OrbitControls } from "@react-three/drei"
import { Canvas, useFrame } from "@react-three/fiber"
import { Suspense, useMemo, useRef, useState } from "react"
import { useMediaQuery } from "@/shared/hooks"
import { motionMs, useReducedMotion } from "@/shared/motion"
import { easeInOut } from "../engine-scene/engine-motion"
import type { EnginePart } from "../engine-scene/engine-parts"
import type { EngineSpec } from "../engine-scene/engine-specs"
import { Studio } from "../studio/studio"
import { ModelReady } from "./model-ready"
import { TouchPan } from "./touch-pan"
import { MAX_ELEVATION } from "./vehicle-camera"
import { type ModelSetup, VehicleModel, type VehicleShape } from "./vehicle-model"

const MS_PER_SECOND = 1000
const STILL_GHOST = 0.7
const MAX_FRAME_STEP = 0.1
const ZOOM_SPEED = 0.6
const TOUCH_ROTATE_SPEED = 0.45
const DAMPING = 0.12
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
  readonly engine: EngineSpec
  readonly broken: EnginePart | null
  readonly still: boolean
  readonly active: boolean
  readonly intro: boolean
}

function Scene({ shape, engine, broken, still, active, intro }: SceneProps) {
  const ghost = useRef(0)
  const played = useRef(0)
  const progress = useRef(0)
  const timing = useMemo(() => {
    const draw = motionMs("--dur-draw") / MS_PER_SECOND
    return {
      enter: draw,
      leave: (2 * motionMs("--dur-slow")) / MS_PER_SECOND,
      introFrom: draw,
      introTo: 2 * draw + motionMs("--dur-breathe") / MS_PER_SECOND,
    }
  }, [])
  useFrame((_, delta) => {
    if (still) {
      ghost.current = active ? STILL_GHOST : 0
      return
    }
    played.current += Math.min(delta, MAX_FRAME_STEP)
    const showing = intro && played.current > timing.introFrom && played.current < timing.introTo
    const step = active || showing ? delta / timing.enter : -delta / timing.leave
    progress.current = Math.min(1, Math.max(0, progress.current + step))
    ghost.current = easeInOut(progress.current)
  })
  return (
    <group>
      <VehicleModel
        setup={SETUP[shape]}
        engine={engine}
        floor={0}
        focus={still ? 1 : FOCUS[shape]}
        ghost={ghost}
        broken={broken}
        still={still}
      />
    </group>
  )
}

export interface VehicleCanvasProps {
  readonly shape: VehicleShape
  readonly engine: EngineSpec
  readonly broken: EnginePart | null
  readonly active: boolean
  readonly intro: boolean
  readonly onReady: () => void
}

export function VehicleCanvas({
  shape,
  engine,
  broken,
  active,
  intro,
  onReady,
}: VehicleCanvasProps) {
  const still = useReducedMotion()
  const touch = useMediaQuery("(pointer: coarse)")
  const [held, setHeld] = useState(false)
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [...CAMERA], fov: FOV }}
      gl={{ antialias: true, alpha: true }}
      fallback={null}
      onPointerDown={() => setHeld(true)}
    >
      <Studio floor={0} />
      <Suspense fallback={null}>
        <Scene
          shape={shape}
          engine={engine}
          broken={broken}
          still={still}
          active={active}
          intro={intro}
        />
        <ModelReady onReady={onReady} />
      </Suspense>
      <OrbitControls
        makeDefault
        zoomSpeed={ZOOM_SPEED}
        enableZoom={!touch}
        enablePan={false}
        enableDamping={!still}
        dampingFactor={DAMPING}
        rotateSpeed={touch ? TOUCH_ROTATE_SPEED : 1}
        autoRotate={!still && !held}
        autoRotateSpeed={0.7}
        minPolarAngle={Math.PI / 2 - MAX_ELEVATION}
        maxPolarAngle={Math.PI / 2.1}
      />
      <TouchPan />
    </Canvas>
  )
}
