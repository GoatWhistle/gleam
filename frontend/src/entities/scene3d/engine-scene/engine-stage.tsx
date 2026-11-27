import { RoundedBox } from "@react-three/drei"
import { type ThreeElements, useFrame } from "@react-three/fiber"
import { createContext, type ReactNode, useContext, useMemo } from "react"
import { Color, MeshStandardMaterial } from "three"
import { motionMs, readToken } from "@/shared/motion"
import { glowAt } from "./engine-motion"
import type { EnginePart } from "./engine-parts"

export type MaterialKind = "iron" | "alloy" | "steel" | "rubber" | "accent"

type EngineMaterials = Readonly<Record<MaterialKind | "fault", MeshStandardMaterial>>

interface EngineStage {
  readonly materials: EngineMaterials
  readonly broken: EnginePart | null
}

const MS_PER_SECOND = 1000
const StageContext = createContext<EngineStage | null>(null)
const FaultContext = createContext(false)

function tokenColor(token: string): Color {
  return new Color(readToken(token))
}

function createMaterials(): EngineMaterials {
  const fault = tokenColor("--engine-fault")
  return {
    iron: new MeshStandardMaterial({
      color: tokenColor("--engine-iron"),
      metalness: 0.55,
      roughness: 0.5,
    }),
    alloy: new MeshStandardMaterial({
      color: tokenColor("--engine-alloy"),
      metalness: 0.85,
      roughness: 0.3,
    }),
    steel: new MeshStandardMaterial({
      color: tokenColor("--engine-steel"),
      metalness: 1,
      roughness: 0.22,
    }),
    rubber: new MeshStandardMaterial({
      color: tokenColor("--engine-rubber"),
      metalness: 0,
      roughness: 0.85,
    }),
    accent: new MeshStandardMaterial({
      color: tokenColor("--engine-accent"),
      metalness: 0.4,
      roughness: 0.35,
    }),
    fault: new MeshStandardMaterial({
      color: fault,
      emissive: fault,
      metalness: 0.3,
      roughness: 0.4,
    }),
  }
}

function useStage(): EngineStage {
  const stage = useContext(StageContext)
  if (stage === null) throw new Error("Engine parts need an engine stage")
  return stage
}

interface StageProps {
  readonly broken: EnginePart | null
  readonly still: boolean
  readonly children: ReactNode
}

export function Stage({ broken, still, children }: StageProps) {
  const materials = useMemo(createMaterials, [])
  const pulse = useMemo(() => motionMs("--dur-pulse") / MS_PER_SECOND, [])
  useFrame((state) => {
    const seconds = state.clock.elapsedTime
    materials.fault.emissiveIntensity = still ? 0.7 : 0.2 + 0.9 * glowAt(seconds, pulse)
  })
  const stage = useMemo(() => ({ materials, broken }), [materials, broken])
  return <StageContext.Provider value={stage}>{children}</StageContext.Provider>
}

export function Part({
  name,
  children,
}: {
  readonly name: EnginePart
  readonly children: ReactNode
}) {
  const { broken } = useStage()
  return <FaultContext.Provider value={broken === name}>{children}</FaultContext.Provider>
}

type ShapeProps = Omit<ThreeElements["mesh"], "material"> & { readonly kind: MaterialKind }

export function useStageMaterial(kind: MaterialKind): MeshStandardMaterial {
  const { materials } = useStage()
  const faulty = useContext(FaultContext)
  return faulty ? materials.fault : materials[kind]
}

export function Shape({ kind, ...props }: ShapeProps) {
  const material = useStageMaterial(kind)
  return <mesh {...props} material={material} />
}

interface PlateProps {
  readonly kind: MaterialKind
  readonly size: readonly [number, number, number]
  readonly radius: number
  readonly position: readonly [number, number, number]
}

export function Plate({ kind, size, radius, position }: PlateProps) {
  const material = useStageMaterial(kind)
  return (
    <RoundedBox args={[...size]} radius={radius} position={[...position]} material={material} />
  )
}
