import { EngineCore } from "../engine-scene/engine-core"
import { EngineDrive } from "../engine-scene/engine-drive"
import type { EnginePart } from "../engine-scene/engine-parts"
import { Stage } from "../engine-scene/engine-stage"

export type Triple = readonly [number, number, number]

interface BayProps {
  readonly at: Triple
  readonly scale: number
  readonly broken: EnginePart | null
  readonly still: boolean
}

export function EngineBay({ at, scale, broken, still }: BayProps) {
  return (
    <group position={[...at]} scale={scale}>
      <Stage broken={broken} still={still} assembled>
        <group position={[-0.5, 0, 0]}>
          <EngineCore />
          <EngineDrive />
        </group>
      </Stage>
    </group>
  )
}
