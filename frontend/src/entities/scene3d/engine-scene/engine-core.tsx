import type { EngineIgnition, EngineSpec } from "./engine-specs"
import { Part, Plate, Shape } from "./engine-stage"

const CYLINDERS = [-0.78, -0.26, 0.26, 0.78]
const ALONG_X = [0, 0, Math.PI / 2] as const
const ALONG_Z = [Math.PI / 2, 0, 0] as const

function Block() {
  return (
    <Part name="block">
      <Shape kind="iron" position={[0, 0, 0]}>
        <boxGeometry args={[2.4, 1.2, 1.1]} />
      </Shape>
      {CYLINDERS.map((x) => (
        <Shape key={x} kind="steel" position={[x, -0.12, 0.56]} rotation={ALONG_Z}>
          <cylinderGeometry args={[0.09, 0.09, 0.04, 24]} />
        </Shape>
      ))}
      <Shape kind="iron" position={[0, -0.45, 0]}>
        <boxGeometry args={[2.5, 0.08, 1.16]} />
      </Shape>
    </Part>
  )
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

function Head({ ignition }: { readonly ignition: EngineIgnition }) {
  return (
    <Part name="head">
      <Shape kind="alloy" position={[0, 0.77, 0]}>
        <boxGeometry args={[2.3, 0.34, 1.02]} />
      </Shape>
      <Plate kind="alloy" size={[2.1, 0.26, 0.78]} radius={0.08} position={[0, 1.07, 0]} />
      {CYLINDERS.map((x) => (
        <group key={x} position={[x, 1.3, 0]}>
          <Igniter ignition={ignition} />
        </group>
      ))}
    </Part>
  )
}

function Intake() {
  return (
    <Part name="intake">
      <Shape kind="alloy" position={[0, 0.8, 0.98]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.16, 0.16, 2, 28]} />
      </Shape>
      {CYLINDERS.map((x) => (
        <Shape key={x} kind="alloy" position={[x, 0.76, 0.74]} rotation={ALONG_Z}>
          <cylinderGeometry args={[0.065, 0.065, 0.4, 16]} />
        </Shape>
      ))}
    </Part>
  )
}

function Turbo() {
  return (
    <Part name="turbo">
      {CYLINDERS.map((x) => (
        <Shape key={x} kind="steel" position={[x, 0.62, -0.7]} rotation={ALONG_Z}>
          <cylinderGeometry args={[0.07, 0.07, 0.36, 16]} />
        </Shape>
      ))}
      <Shape kind="steel" position={[0.1, 0.62, -0.9]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.1, 0.1, 1.9, 20]} />
      </Shape>
      <group position={[1.3, 0.62, -0.95]}>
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

function Pan() {
  return (
    <Part name="pan">
      <Shape kind="iron" position={[0, -0.8, 0]}>
        <boxGeometry args={[2.1, 0.38, 0.94]} />
      </Shape>
      <Shape kind="steel" position={[0.6, -1.01, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.06, 16]} />
      </Shape>
    </Part>
  )
}

function Timing() {
  return (
    <Part name="timing">
      <Plate kind="alloy" size={[0.14, 1.56, 1.02]} radius={0.05} position={[-1.27, 0.15, 0]} />
    </Part>
  )
}

export function EngineCore({ engine }: { readonly engine: EngineSpec }) {
  return (
    <>
      <Block />
      <Head ignition={engine.ignition} />
      <Intake />
      <Turbo />
      <Pan />
      <Timing />
    </>
  )
}
