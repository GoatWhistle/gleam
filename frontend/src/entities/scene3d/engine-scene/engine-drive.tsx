import { useMemo } from "react"
import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three"
import { Part, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const
const BELT_X = -1.44
const BELT_PATH: readonly (readonly [number, number])[] = [
  [-0.66, 0],
  [-0.5, 0.26],
  [0.1, 0.33],
  [0.58, 0.28],
  [0.66, 0.02],
  [0.38, -0.22],
  [-0.3, -0.27],
  [-0.56, -0.2],
]
const FINS = Array.from({ length: 13 }, (_, index) => -0.5 + index * 0.1)
const RIBS = [1.95, 2.35, 2.75]

function Belt() {
  const tube = useMemo(() => {
    const points = BELT_PATH.map(([y, z]) => new Vector3(BELT_X, y, z))
    return new TubeGeometry(new CatmullRomCurve3(points, true), 96, 0.032, 10, true)
  }, [])
  return (
    <Part name="belt">
      <Shape kind="steel" position={[BELT_X, -0.38, 0]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.26, 0.26, 0.12, 40]} />
      </Shape>
      <Shape kind="steel" position={[BELT_X, 0.42, 0.08]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.17, 0.17, 0.1, 32]} />
      </Shape>
      <Shape kind="rubber" geometry={tube} />
    </Part>
  )
}

function Alternator() {
  return (
    <Part name="alternator">
      <Shape kind="alloy" position={[-1.22, 0.5, 0.62]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.22, 0.22, 0.34, 32]} />
      </Shape>
      <Shape kind="steel" position={[-1.44, 0.5, 0.62]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.09, 0.09, 0.1, 24]} />
      </Shape>
    </Part>
  )
}

function Radiator() {
  return (
    <Part name="radiator">
      <Shape kind="iron" position={[-2.15, 0.1, 0]}>
        <boxGeometry args={[0.1, 1.5, 1.45]} />
      </Shape>
      {FINS.map((y) => (
        <Shape key={y} kind="steel" position={[-2.21, y + 0.1, 0]}>
          <boxGeometry args={[0.04, 0.025, 1.3]} />
        </Shape>
      ))}
      <Shape kind="rubber" position={[-1.75, 0.62, 0.3]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.06, 0.06, 0.75, 16]} />
      </Shape>
    </Part>
  )
}

function Fuel() {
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

function Compressor() {
  return (
    <Part name="compressor">
      <Shape kind="alloy" position={[0.95, -0.35, 0.66]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.18, 0.18, 0.5, 28]} />
      </Shape>
      <Shape kind="steel" position={[1.24, -0.35, 0.66]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.12, 0.12, 0.08, 24]} />
      </Shape>
    </Part>
  )
}

function Clutch() {
  return (
    <Part name="clutch">
      <Shape kind="alloy" position={[1.42, -0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.62, 0.38, 40]} />
      </Shape>
    </Part>
  )
}

function Gearbox() {
  return (
    <Part name="gearbox">
      <Shape kind="alloy" position={[2.35, -0.1, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.32, 0.48, 1.3, 40]} />
      </Shape>
      {RIBS.map((x) => (
        <Shape key={x} kind="iron" position={[x, -0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.43 - (x - 1.95) * 0.12, 0.025, 10, 48]} />
        </Shape>
      ))}
      <Shape kind="steel" position={[3.22, -0.1, 0]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.07, 0.07, 0.42, 16]} />
      </Shape>
    </Part>
  )
}

export function EngineDrive() {
  return (
    <>
      <Belt />
      <Alternator />
      <Radiator />
      <Fuel />
      <Compressor />
      <Clutch />
      <Gearbox />
    </>
  )
}
