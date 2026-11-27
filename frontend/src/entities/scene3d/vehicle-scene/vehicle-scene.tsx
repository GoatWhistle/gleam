import type { ReactNode } from "react"
import { useMediaQuery } from "@/shared/hooks"
import { faultPart } from "../engine-scene/engine-parts"
import { SceneCard } from "../scene-card/scene-card"
import { VehicleCanvas } from "./vehicle-canvas"
import type { VehicleShape } from "./vehicle-model"

const WIDE = "(min-width: 64rem)"

interface VehicleSceneProps {
  readonly shape: VehicleShape | null
  readonly label: string
  readonly header: ReactNode
  readonly footer: ReactNode
  readonly faultCode: string | null
  readonly className?: string | undefined
}

export function VehicleScene({
  shape,
  label,
  header,
  footer,
  faultCode,
  className,
}: VehicleSceneProps) {
  const wide = useMediaQuery(WIDE)
  return (
    <SceneCard header={header} footer={footer} label={label} shape="square" className={className}>
      {wide && shape !== null ? (
        <VehicleCanvas shape={shape} broken={faultPart(faultCode)} />
      ) : undefined}
    </SceneCard>
  )
}
