import type { EngineBank, EngineFrame } from "./engine-frame"
import type { EngineIgnition } from "./engine-specs"
import { Part, Plate, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const
const ALONG_Z = [Math.PI / 2, 0, 0] as const
const CRANK_Y = -0.2

interface BlockProps {
  readonly frame: EngineFrame
  readonly ignition: EngineIgnition
}

function Igniter({ ignition }: { readonly ignition: EngineIgnition }) {
  if (ignition === "compression") {
    return (
      <Shape kind="steel" position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.3, 12]} />
      </Shape>
    )
  }
  return (
    <>
      <Shape kind="rubber">
        <cylinderGeometry args={[0.07, 0.07, 0.24, 20]} />
      </Shape>
      <Shape kind="steel" position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.05, 16]} />
      </Shape>
    </>
  )
}

function InlineBlock({ frame, ignition }: BlockProps) {
  const { length } = frame
  const cylinders = frame.banks[0]?.cylinders ?? []
  return (
    <>
      <Part name="block">
        <Shape kind="iron">
          <boxGeometry args={[length, 1.2, 1.1]} />
        </Shape>
        {cylinders.map((x) => (
          <Shape key={x} kind="steel" position={[x, -0.12, 0.56]} rotation={ALONG_Z}>
            <cylinderGeometry args={[0.09, 0.09, 0.04, 24]} />
          </Shape>
        ))}
        <Shape kind="iron" position={[0, -0.45, 0]}>
          <boxGeometry args={[length + 0.1, 0.08, 1.16]} />
        </Shape>
      </Part>
      <Part name="head">
        <Shape kind="alloy" position={[0, 0.77, 0]}>
          <boxGeometry args={[length - 0.1, 0.34, 1.02]} />
        </Shape>
        <Plate
          kind="iron"
          size={[length - 0.3, 0.26, 0.78]}
          radius={0.08}
          position={[0, 1.07, 0]}
        />
        {cylinders.map((x) => (
          <group key={x} position={[x, 1.3, 0]}>
            <Igniter ignition={ignition} />
          </group>
        ))}
      </Part>
    </>
  )
}

interface BankProps {
  readonly bank: EngineBank
  readonly length: number
  readonly ignition: EngineIgnition
}

function VeeBank({ bank, length, ignition }: BankProps) {
  const outer = Math.sign(bank.tilt)
  return (
    <group position={[0, CRANK_Y, 0]} rotation={[bank.tilt, 0, 0]}>
      <Part name="block">
        <Shape kind="iron" position={[bank.shift, 0.6, 0]}>
          <boxGeometry args={[length, 0.78, 0.62]} />
        </Shape>
      </Part>
      <Part name="head">
        <Shape kind="alloy" position={[bank.shift, 1.14, 0]}>
          <boxGeometry args={[length - 0.08, 0.3, 0.6]} />
        </Shape>
        <Plate
          kind="iron"
          size={[length - 0.22, 0.2, 0.46]}
          radius={0.06}
          position={[bank.shift, 1.38, 0]}
        />
        {bank.cylinders.map((x) => (
          <group key={x} position={[x, 1.6, 0]}>
            <Igniter ignition={ignition} />
          </group>
        ))}
      </Part>
      <Part name="exhaust">
        <Shape kind="steel" position={[bank.shift, 0.95, outer * 0.4]} rotation={ALONG_X}>
          <cylinderGeometry args={[0.085, 0.085, length - 0.2, 20]} />
        </Shape>
      </Part>
    </group>
  )
}

function VeeBlock({ frame, ignition }: BlockProps) {
  const bankLength = frame.length - Math.abs((frame.banks[0]?.shift ?? 0) * 2)
  return (
    <>
      <Part name="block">
        <Shape kind="iron" position={[0, -0.25, 0]}>
          <boxGeometry args={[frame.length, 0.62, 1.3]} />
        </Shape>
        <Shape kind="iron" position={[0, -0.55, 0]}>
          <boxGeometry args={[frame.length + 0.1, 0.08, 1.36]} />
        </Shape>
      </Part>
      {frame.banks.map((bank) => (
        <VeeBank key={bank.tilt} bank={bank} length={bankLength} ignition={ignition} />
      ))}
    </>
  )
}

export function EngineBlock({ frame, ignition }: BlockProps) {
  return frame.vee ? (
    <VeeBlock frame={frame} ignition={ignition} />
  ) : (
    <InlineBlock frame={frame} ignition={ignition} />
  )
}
