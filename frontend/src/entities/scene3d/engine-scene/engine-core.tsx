import { EngineBlock } from "./engine-block"
import type { EngineFrame } from "./engine-frame"
import type { EngineIgnition, EngineSpec } from "./engine-specs"
import { Part, Plate, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const
const ALONG_Z = [Math.PI / 2, 0, 0] as const

interface FrameProps {
  readonly frame: EngineFrame
}

interface FuelProps extends FrameProps {
  readonly ignition: EngineIgnition
}

function Intake({ frame, ignition }: FuelProps) {
  if (frame.vee) {
    return (
      <Part name="intake">
        <Shape kind="alloy" position={[0, 0.5, 0]}>
          <boxGeometry args={[frame.length - 0.3, 0.22, 0.62]} />
        </Shape>
        {ignition === "spark" ? (
          <Shape kind="iron" position={[0, 1.12, 0]}>
            <cylinderGeometry args={[0.34, 0.34, 0.12, 36]} />
          </Shape>
        ) : null}
      </Part>
    )
  }
  const cylinders = frame.banks[0]?.cylinders ?? []
  return (
    <Part name="intake">
      <Shape kind="alloy" position={[0, 0.8, 0.98]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.16, 0.16, frame.length - 0.4, 28]} />
      </Shape>
      {cylinders.map((x) => (
        <Shape key={x} kind="alloy" position={[x, 0.76, 0.74]} rotation={ALONG_Z}>
          <cylinderGeometry args={[0.065, 0.065, 0.4, 16]} />
        </Shape>
      ))}
    </Part>
  )
}

function InlineExhaust({ frame }: FrameProps) {
  const cylinders = frame.banks[0]?.cylinders ?? []
  return (
    <Part name="exhaust">
      {cylinders.map((x) => (
        <Shape key={x} kind="steel" position={[x, 0.62, -0.7]} rotation={ALONG_Z}>
          <cylinderGeometry args={[0.07, 0.07, 0.36, 16]} />
        </Shape>
      ))}
      <Shape kind="steel" position={[0.1, 0.62, -0.9]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.1, 0.1, frame.length - 0.5, 20]} />
      </Shape>
    </Part>
  )
}

function Fuel({ frame, ignition }: FuelProps) {
  if (frame.vee && ignition === "spark") {
    return (
      <Part name="fuel">
        <Shape kind="alloy" position={[0, 0.78, 0]}>
          <boxGeometry args={[0.36, 0.34, 0.36]} />
        </Shape>
      </Part>
    )
  }
  if (frame.vee) {
    return (
      <Part name="fuel">
        <Shape kind="alloy" position={[0.1, 0.76, 0]}>
          <boxGeometry args={[frame.length * 0.45, 0.26, 0.3]} />
        </Shape>
      </Part>
    )
  }
  return (
    <Part name="fuel">
      <Shape kind="alloy" position={[0.25, -0.3, 0.68]}>
        <boxGeometry args={[0.36, 0.3, 0.26]} />
      </Shape>
      <Shape kind="steel" position={[0.25, 0.25, 0.7]}>
        <cylinderGeometry args={[0.035, 0.035, 0.8, 12]} />
      </Shape>
    </Part>
  )
}

function Pan({ frame }: FrameProps) {
  const width = frame.vee ? 1.1 : 0.94
  const top = frame.vee ? -0.78 : -0.8
  return (
    <Part name="pan">
      <Shape kind="iron" position={[0, top, 0]}>
        <boxGeometry args={[frame.length - 0.3, 0.38, width]} />
      </Shape>
      <Shape kind="steel" position={[0.6, top - 0.21, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.06, 16]} />
      </Shape>
    </Part>
  )
}

function Timing({ frame }: FrameProps) {
  const size = frame.vee ? ([0.14, 1.2, 1.5] as const) : ([0.14, 1.56, 1.02] as const)
  return (
    <Part name="timing">
      <Plate
        kind="alloy"
        size={size}
        radius={0.05}
        position={[frame.front - 0.07, frame.vee ? 0 : 0.15, 0]}
      />
    </Part>
  )
}

interface CoreProps extends FrameProps {
  readonly engine: EngineSpec
}

export function EngineCore({ engine, frame }: CoreProps) {
  return (
    <>
      <EngineBlock frame={frame} ignition={engine.ignition} />
      <Intake frame={frame} ignition={engine.ignition} />
      {frame.vee ? null : <InlineExhaust frame={frame} />}
      <Fuel frame={frame} ignition={engine.ignition} />
      <Pan frame={frame} />
      <Timing frame={frame} />
    </>
  )
}
