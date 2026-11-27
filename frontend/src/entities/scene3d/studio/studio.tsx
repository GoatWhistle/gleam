import { ContactShadows, Environment, Lightformer } from "@react-three/drei"

const QUARTER = Math.PI / 2

export function Studio({ floor }: { readonly floor: number }) {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 7, 4]} intensity={1.2} />
      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={2.4}
          position={[0, 6, 0]}
          rotation-x={QUARTER}
          scale={[12, 12, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          position={[-6, 1, 0]}
          rotation-y={QUARTER}
          scale={[12, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          position={[6, 1, 0]}
          rotation-y={-QUARTER}
          scale={[12, 3, 1]}
        />
        <Lightformer form="ring" intensity={3} position={[3, 3, 6]} scale={2.5} />
      </Environment>
      <ContactShadows position={[0, floor, 0]} opacity={0.4} scale={14} blur={2.6} far={4} />
    </>
  )
}
