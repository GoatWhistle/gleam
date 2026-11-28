import { useMemo } from "react"
import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three"
import type { EngineFrame } from "./engine-frame"
import { Part, Shape } from "./engine-stage"

const ALONG_X = [0, 0, Math.PI / 2] as const
const BELT_GAP = 0.24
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
const FIRST_RIB = 0.75
const RIBS = [FIRST_RIB, FIRST_RIB + 0.4, FIRST_RIB + 0.8]

interface FrameProps {
  readonly frame: EngineFrame
}

function Belt({ frame }: FrameProps) {
  const x = frame.front - BELT_GAP
  const tube = useMemo(() => {
    const points = BELT_PATH.map(([y, z]) => new Vector3(x, y, z))
    return new TubeGeometry(new CatmullRomCurve3(points, true), 96, 0.032, 10, true)
  }, [x])
  return (
    <Part name="belt">
      <Shape kind="steel" position={[x, -0.38, 0]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.26, 0.26, 0.12, 40]} />
      </Shape>
      <Shape kind="steel" position={[x, 0.42, 0.08]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.17, 0.17, 0.1, 32]} />
      </Shape>
      <Shape kind="rubber" geometry={tube} />
    </Part>
  )
}

function Alternator({ frame }: FrameProps) {
  const y = frame.vee ? -0.2 : 0.5
  const z = frame.vee ? 0.85 : 0.62
  return (
    <Part name="alternator">
      <Shape kind="alloy" position={[frame.front - 0.02, y, z]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.22, 0.22, 0.34, 32]} />
      </Shape>
      <Shape kind="steel" position={[frame.front - BELT_GAP, y, z]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.09, 0.09, 0.1, 24]} />
      </Shape>
    </Part>
  )
}

function Radiator({ frame }: FrameProps) {
  const x = frame.front - 0.95
  const width = frame.vee ? 1.7 : 1.45
  return (
    <Part name="radiator">
      <Shape kind="iron" position={[x, 0.1, 0]}>
        <boxGeometry args={[0.1, 1.5, width]} />
      </Shape>
      {FINS.map((y) => (
        <Shape key={y} kind="steel" position={[x - 0.06, y + 0.1, 0]}>
          <boxGeometry args={[0.04, 0.025, width - 0.15]} />
        </Shape>
      ))}
      <Shape kind="rubber" position={[frame.front - 0.55, 0.62, 0.3]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.06, 0.06, 0.75, 16]} />
      </Shape>
    </Part>
  )
}

function Clutch({ frame }: FrameProps) {
  return (
    <Part name="clutch">
      <Shape kind="alloy" position={[frame.rear + 0.22, -0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.62, 0.38, 40]} />
      </Shape>
    </Part>
  )
}

function Gearbox({ frame }: FrameProps) {
  const { rear } = frame
  return (
    <Part name="gearbox">
      <Shape kind="alloy" position={[rear + 1.15, -0.1, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.32, 0.48, 1.3, 40]} />
      </Shape>
      {RIBS.map((offset) => (
        <Shape
          key={offset}
          kind="iron"
          position={[rear + offset, -0.1, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <torusGeometry args={[0.43 - (offset - FIRST_RIB) * 0.12, 0.025, 10, 48]} />
        </Shape>
      ))}
      <Shape kind="steel" position={[rear + 2.02, -0.1, 0]} rotation={ALONG_X}>
        <cylinderGeometry args={[0.07, 0.07, 0.42, 16]} />
      </Shape>
    </Part>
  )
}

export function EngineDrive({ frame }: FrameProps) {
  return (
    <>
      <Belt frame={frame} />
      <Alternator frame={frame} />
      <Radiator frame={frame} />
      <Clutch frame={frame} />
      <Gearbox frame={frame} />
    </>
  )
}
