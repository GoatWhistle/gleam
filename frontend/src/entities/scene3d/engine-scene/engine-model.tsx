import { useMemo } from "react"
import { EngineCore } from "./engine-core"
import { EngineDrive } from "./engine-drive"
import { engineFrame } from "./engine-frame"
import type { EnginePart } from "./engine-parts"
import type { EngineSpec } from "./engine-specs"
import { Stage } from "./engine-stage"
import { EngineUnits } from "./engine-units"

const DRIVE_CENTER = -0.5

interface EngineModelProps {
  readonly engine: EngineSpec
  readonly scale: number
  readonly broken: EnginePart | null
  readonly still: boolean
}

export function EngineModel({ engine, scale, broken, still }: EngineModelProps) {
  const frame = useMemo(() => engineFrame(engine), [engine])
  return (
    <group scale={scale * frame.fit}>
      <Stage broken={broken} still={still}>
        <group position={[DRIVE_CENTER, 0, 0]}>
          <EngineCore engine={engine} frame={frame} />
          <EngineDrive frame={frame} />
          <EngineUnits frame={frame} units={engine.units} />
        </group>
      </Stage>
    </group>
  )
}
