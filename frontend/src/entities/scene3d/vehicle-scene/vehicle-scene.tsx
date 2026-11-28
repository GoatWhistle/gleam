import { type ReactNode, useMemo, useState } from "react"
import { useMediaQuery } from "@/shared/hooks"
import { useReducedMotion } from "@/shared/motion"
import { faultPart } from "../engine-scene/engine-parts"
import { engineSpec } from "../engine-scene/engine-specs"
import { SceneCard } from "../scene-card/scene-card"
import { SceneStage } from "../scene-stage/scene-stage"
import { VehicleCanvas } from "./vehicle-canvas"
import type { VehicleShape } from "./vehicle-model"

const WIDE = "(min-width: 64rem)"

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
  const [pinned, setPinned] = useState(false)
  const live = (wide || alwaysLive) && shape !== null
  const active = hovered || pinned || highlight
  return (
    <SceneCard header={header} footer={footer} className={className}>
      {live ? (
        <SceneStage
          label={label}
          pressed={pinned}
          onToggle={() => setPinned((value) => !value)}
          onHover={setHovered}
        >
          <VehicleCanvas
            shape={shape}
            engine={engine}
            broken={faultPart(faultCode, engine)}
            active={active}
            intro={!still && faultCode !== null}
          />
        </SceneStage>
      ) : undefined}
    </SceneCard>
  )
}
