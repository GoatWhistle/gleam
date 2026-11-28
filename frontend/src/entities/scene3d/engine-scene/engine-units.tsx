import type { ReactElement } from "react"
import type { EngineFrame } from "./engine-frame"
import type { EngineUnit } from "./engine-specs"
import { Part, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const
const BELT_GAP = 0.24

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

function Egr({ frame }: FrameProps) {
  const position = frame.vee
    ? ([frame.front + 0.4, 0.68, 0] as const)
    : ([frame.front + 0.4, 1.0, 0.74] as const)
  return (
    <Part name="egr">
      <group position={[...position]}>
        <Shape kind="alloy">
          <cylinderGeometry args={[0.13, 0.15, 0.12, 28]} />
        </Shape>
        <Shape kind="iron" position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.09, 32]} />
        </Shape>
        <Shape kind="steel" position={[0, -0.16, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.24, 12]} />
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

function Steering({ frame }: FrameProps) {
  const z = frame.vee ? -0.85 : -0.74
  return (
    <Part name="steering">
      <Shape kind="alloy" position={[frame.front + 0.1, -0.05, z]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.14, 0.14, 0.3, 28]} />
      </Shape>
      <Shape kind="steel" position={[frame.front - BELT_GAP, -0.05, z]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.11, 0.11, 0.08, 24]} />
      </Shape>
      <Shape kind="rubber" position={[frame.front + 0.1, 0.2, z]}>
        <cylinderGeometry args={[0.08, 0.08, 0.18, 20]} />
      </Shape>
    </Part>
  )
}

const UNITS: Readonly<Record<EngineUnit, (props: FrameProps) => ReactElement>> = {
  turbo: Turbo,
  egr: Egr,
  compressor: Compressor,
  steering: Steering,
}

interface UnitsProps extends FrameProps {
  readonly units: readonly EngineUnit[]
}

export function EngineUnits({ frame, units }: UnitsProps) {
  return (
    <>
      {units.map((unit) => {
        const Unit = UNITS[unit]
        return <Unit key={unit} frame={frame} />
      })}
    </>
  )
}
