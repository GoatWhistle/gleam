import type { EngineFrame } from "./engine-frame"
import { Part, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const

interface FrameProps {
  readonly frame: EngineFrame
}

function Turbo({ frame }: FrameProps) {
  const position = frame.vee
    ? ([frame.rear + 0.15, 0.85, 0] as const)
    : ([frame.rear + 0.1, 0.62, -0.95] as const)
  return (
    <Part name="turbo">
      <group position={[...position]}>
        <Shape kind="steel" rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.2, 0.11, 18, 40]} />
        </Shape>
        <Shape kind="alloy" rotation={ALONG_X}>
          <cylinderGeometry args={[0.14, 0.14, 0.32, 24]} />
        </Shape>
        <Shape kind="steel" position={[0.12, -0.42, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.6, 16]} />
        </Shape>
      </group>
    </Part>
  )
}

function Compressor({ frame }: FrameProps) {
  const body = frame.vee
    ? ([frame.front + 0.05, 0.9, 0] as const)
    : ([frame.rear - 0.25, -0.35, 0.66] as const)
  return (
    <Part name="compressor">
      <group position={[...body]}>
        <Shape kind="alloy" rotation={ALONG_X}>
          <cylinderGeometry args={[0.18, 0.18, 0.5, 28]} />
        </Shape>
        <Shape kind="steel" position={[frame.vee ? -0.29 : 0.29, 0, 0]} rotation={ALONG_X}>
          <cylinderGeometry args={[0.12, 0.12, 0.08, 24]} />
        </Shape>
      </group>
    </Part>
  )
}

export function EngineUnits({ frame }: FrameProps) {
  return (
    <>
      <Turbo frame={frame} />
      <Compressor frame={frame} />
    </>
  )
}
