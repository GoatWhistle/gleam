import { EngineModel } from "../engine-scene/engine-model"
import type { EnginePart } from "../engine-scene/engine-parts"
import type { EngineSpec } from "../engine-scene/engine-specs"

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
    <group position={[...at]}>
      <EngineModel engine={engine} scale={scale} broken={broken} still={still} />
    </group>
  )
}
