import { type ReactNode, useState } from "react"
import { useMediaQuery } from "@/shared/hooks"
import { useReducedMotion } from "@/shared/motion"
import { faultPart } from "../engine-scene/engine-parts"
import { SceneCard } from "../scene-card/scene-card"
import { SceneStage } from "../scene-stage/scene-stage"
import { VehicleCanvas } from "./vehicle-canvas"
import type { VehicleShape } from "./vehicle-model"

const WIDE = "(min-width: 64rem)"

interface VehicleSceneProps {
  readonly shape: VehicleShape | null
  readonly label: string
  readonly header: ReactNode
  readonly footer: ReactNode
  readonly faultCode: string | null
  readonly highlight?: boolean
  readonly className?: string | undefined
}

export function VehicleScene({
  shape,
  label,
  header,
  footer,
  faultCode,
  highlight = false,
  className,
}: VehicleSceneProps) {
  const wide = useMediaQuery(WIDE)
  const still = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const live = wide && shape !== null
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
            broken={faultPart(faultCode)}
            active={active}
            intro={!still && faultCode !== null}
          />
        </SceneStage>
      ) : undefined}
    </SceneCard>
  )
}
