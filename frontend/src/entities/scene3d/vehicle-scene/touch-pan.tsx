import { useThree } from "@react-three/fiber"
import { useEffect } from "react"

export function TouchPan() {
  const controls = useThree((state) => state.controls)
  const connected = useThree((state) => state.events.connected)
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    if (controls === null) return
    for (const element of [connected, canvas]) {
      if (element instanceof HTMLElement) element.style.touchAction = "pan-y"
    }
  }, [controls, connected, canvas])
  return null
}
