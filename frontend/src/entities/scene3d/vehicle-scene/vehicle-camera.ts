import { useFrame, useThree } from "@react-three/fiber"
import { useLayoutEffect, useMemo } from "react"
import { type PerspectiveCamera, Vector3 } from "three"

export type Triple = readonly [number, number, number]

export const MAX_ELEVATION = 0.45
const NEAR_MARGIN = 0.35
const ZOOM_STEP = 0.001
const CLOSEST = 0.45
const FARTHEST = 1.15

interface Controls {
  readonly target: Vector3
  minDistance: number
  maxDistance: number
}

export function fitDistance(dims: Triple, fovDegrees: number, aspect: number): number {
  const [width, height, depth] = dims
  const across = Math.hypot(width, depth)
  const vertical = height * Math.cos(MAX_ELEVATION) + across * Math.sin(MAX_ELEVATION)
  const half = Math.tan((fovDegrees * Math.PI) / 360)
  const byHeight = vertical / 2 / half
  const byWidth = across / 2 / (half * aspect)
  return Math.max(byHeight, byWidth) + (across / 2) * NEAR_MARGIN
}

interface CameraOptions {
  readonly dims: Triple
  readonly floor: number
  readonly bay: Triple
  readonly focus: number
  readonly ghost: { readonly current: number }
}

export function useVehicleCamera({ dims, floor, bay, focus, ghost }: CameraOptions): void {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const controls = useThree((state) => state.controls) as Controls | null
  const base = useMemo(() => new Vector3(0, floor + dims[1] / 2, 0), [floor, dims])
  const engine = useMemo(() => new Vector3(bay[0], floor + bay[1], bay[2]), [floor, bay])
  useLayoutEffect(() => {
    if (height === 0) return
    const direction = camera.position.clone().sub(base).normalize()
    const distance = fitDistance(dims, camera.fov, width / height)
    camera.position.copy(base).addScaledVector(direction, distance)
    camera.updateProjectionMatrix()
    if (controls === null) return
    controls.minDistance = distance * CLOSEST
    controls.maxDistance = distance * FARTHEST
  }, [camera, controls, base, dims, width, height])
  useFrame((state) => {
    const amount = ghost.current
    const zoom = 1 + (focus - 1) * amount
    if (Math.abs(camera.zoom - zoom) > ZOOM_STEP) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    const controls = state.controls as Controls | null
    controls?.target.lerpVectors(base, engine, amount)
  })
}
