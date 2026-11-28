import { useGLTF } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import { useMemo } from "react"
import { Box3, type Material, Mesh, type Object3D, Vector3 } from "three"
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js"
import type { EnginePart } from "../engine-scene/engine-parts"
import type { EngineSpec } from "../engine-scene/engine-specs"
import { type Triple, useVehicleCamera } from "./vehicle-camera"
import { EngineBay } from "./vehicle-parts"

export type VehicleShape = "offroad" | "bus" | "truck"

export interface ModelSetup {
  readonly url: string
  readonly turn: number
  readonly bay: Triple
  readonly bayScale: number
}

const TARGET_LENGTH = 5
const GHOST_OPACITY = 0.12
const SEE_THROUGH = 0.01

interface Fade {
  readonly material: Material
  readonly opacity: number
  readonly transparent: boolean
  readonly depthWrite: boolean
}

interface Prepared {
  readonly scene: Object3D
  readonly fading: readonly Fade[]
  readonly scale: number
  readonly offset: readonly [number, number, number]
  readonly dims: Triple
}

function ghostable(material: Material): Fade {
  const copy = material.clone()
  return {
    material: copy,
    opacity: copy.opacity,
    transparent: copy.transparent,
    depthWrite: copy.depthWrite,
  }
}

function applyFade(fade: Fade, ghost: number): void {
  const { material } = fade
  const seeThrough = ghost > SEE_THROUGH
  const transparent = fade.transparent || seeThrough
  if (material.transparent !== transparent) {
    material.transparent = transparent
    material.needsUpdate = true
  }
  material.opacity = fade.opacity * (1 - (1 - GHOST_OPACITY) * ghost)
  material.depthWrite = fade.depthWrite && ghost < 0.5
}

function prepare(source: Object3D, turn: number): Prepared {
  const scene = clone(source)
  scene.rotation.y = turn
  scene.updateMatrixWorld(true)
  const fading: Fade[] = []
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const list: Material[] = Array.isArray(object.material) ? object.material : [object.material]
    const copies = list.map(ghostable)
    fading.push(...copies)
    const materials = copies.map((fade) => fade.material)
    object.material = Array.isArray(object.material) ? materials : materials[0]
  })
  const box = new Box3().setFromObject(scene)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const scale = TARGET_LENGTH / Math.max(size.x, size.z, Number.EPSILON)
  return {
    scene,
    fading,
    scale,
    offset: [-center.x, -box.min.y, -center.z],
    dims: [size.x * scale, size.y * scale, size.z * scale],
  }
}

interface VehicleModelProps {
  readonly setup: ModelSetup
  readonly engine: EngineSpec
  readonly floor: number
  readonly focus: number
  readonly ghost: { readonly current: number }
  readonly broken: EnginePart | null
  readonly still: boolean
}

export function VehicleModel({
  setup,
  engine,
  floor,
  focus,
  ghost,
  broken,
  still,
}: VehicleModelProps) {
  const gltf = useGLTF(setup.url, false, true)
  const model = useMemo(() => prepare(gltf.scene, setup.turn), [gltf.scene, setup.turn])
  useVehicleCamera({ dims: model.dims, floor, bay: setup.bay, focus, ghost })
  useFrame(() => {
    for (const fade of model.fading) applyFade(fade, ghost.current)
  })
  return (
    <group>
      <group scale={model.scale}>
        <primitive object={model.scene} position={[...model.offset]} />
      </group>
      <EngineBay
        at={setup.bay}
        scale={setup.bayScale}
        engine={engine}
        broken={broken}
        still={still}
      />
    </group>
  )
}
