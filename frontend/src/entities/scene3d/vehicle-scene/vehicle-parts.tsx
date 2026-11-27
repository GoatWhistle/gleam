import { EngineCore } from "../engine-scene/engine-core"
import { EngineDrive } from "../engine-scene/engine-drive"
import type { EnginePart } from "../engine-scene/engine-parts"
import type { EngineSpec } from "../engine-scene/engine-specs"
import { Stage } from "../engine-scene/engine-stage"

import type { Triple } from "./vehicle-camera"

interface BayProps {
  readonly at: Triple
  readonly scale: number
  readonly engine: EngineSpec
  readonly broken: EnginePart | null
  readonly still: boolean
}

export function EngineBay({ at, scale, engine, broken, still }: BayProps) {
  return (
    <group position={[...at]} scale={scale}>
      <Stage broken={broken} still={still}>
        <group position={[-0.5, 0, 0]}>
          <EngineCore engine={engine} />
          <EngineDrive />
        </group>
      </Stage>
    </group>
  )
}
