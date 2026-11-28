import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useMemo,
  useState,
} from "react"
import { useMediaQuery } from "@/shared/hooks"
import { useReducedMotion } from "@/shared/motion"
import { reloadStaleBuild } from "@/shared/runtime"
import { faultPart } from "../engine-scene/engine-parts"
import { engineSpec } from "../engine-scene/engine-specs"
import { SceneCard } from "../scene-card/scene-card"
import { SceneStage } from "../scene-stage/scene-stage"
import type { VehicleCanvasProps } from "./vehicle-canvas"
import type { VehicleShape } from "./vehicle-model"
import styles from "./vehicle-scene.module.css"

const WIDE = "(min-width: 64rem)"

const VehicleCanvas = lazy<ComponentType<VehicleCanvasProps>>(() =>
  import("./vehicle-canvas").then(
    (module) => ({ default: module.VehicleCanvas }),
    () => {
      reloadStaleBuild()
      return { default: () => null }
    },
  ),
)

const POSTER: Readonly<Record<VehicleShape, string>> = {
  offroad: "/renders/offroad.webp",
  truck: "/renders/truck.webp",
  bus: "/renders/bus.webp",
}

interface VehicleSceneProps {
  readonly shape: VehicleShape | null
  readonly engineModel: string
  readonly label: string
  readonly header: ReactNode
  readonly footer: ReactNode
  readonly faultCode: string | null
  readonly highlight?: boolean
  readonly alwaysLive?: boolean
  readonly className?: string | undefined
}

export function VehicleScene({
  shape,
  engineModel,
  label,
  header,
  footer,
  faultCode,
  highlight = false,
  alwaysLive = false,
  className,
}: VehicleSceneProps) {
  const wide = useMediaQuery(WIDE)
  const still = useReducedMotion()
  const engine = useMemo(() => engineSpec(engineModel), [engineModel])
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(alwaysLive && faultCode !== null)
  const live = (wide || alwaysLive) && shape !== null
  const active = hovered || pinned || highlight
  const [ready, setReady] = useState(false)
  const markReady = useCallback(() => setReady(true), [])
  return (
    <SceneCard header={header} footer={footer} className={className}>
      {live ? (
        <SceneStage
          label={label}
          pressed={pinned}
          onToggle={() => setPinned((value) => !value)}
          onHover={setHovered}
        >
          <Suspense fallback={null}>
            <VehicleCanvas
              shape={shape}
              engine={engine}
              broken={faultPart(faultCode, engine)}
              active={active}
              intro={!still && faultCode !== null}
              onReady={markReady}
            />
          </Suspense>
          <img
            src={POSTER[shape]}
            alt=""
            className={styles.poster}
            data-ready={ready || undefined}
          />
        </SceneStage>
      ) : undefined}
    </SceneCard>
  )
}
