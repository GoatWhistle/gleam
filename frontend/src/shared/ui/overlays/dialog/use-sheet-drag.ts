import { type PointerEvent, type RefObject, useRef } from "react"
import { motionMs, readEasing } from "../../../motion"

const CLOSE_SHARE = 0.25
const FLICK_SPEED = 0.11
const RESISTANCE = 2

interface Drag {
  readonly id: number
  readonly y: number
  offset: number
  lastY: number
  lastTime: number
  speed: number
}

function resisted(distance: number): number {
  return distance >= 0 ? distance : -Math.sqrt(-distance) * RESISTANCE
}

export interface SheetDrag {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void
}

export function useSheetDrag(
  target: RefObject<HTMLElement | null>,
  enabled: boolean,
  onClose: () => void,
): SheetDrag {
  const drag = useRef<Drag | null>(null)
  const settle = (offset: number) => {
    const element = target.current
    if (element === null) return
    element.style.transform = ""
    if (offset === 0) return
    element.animate([{ transform: `translateY(${offset}px)` }, { transform: "translateY(0)" }], {
      duration: motionMs("--dur-base"),
      easing: readEasing("--ease-drawer"),
    })
  }
  const end = (event: PointerEvent<HTMLElement>, allowClose: boolean) => {
    const current = drag.current
    drag.current = null
    if (current === null || current.id !== event.pointerId) return
    const height = target.current?.offsetHeight ?? 0
    const flick = current.offset > 0 && current.speed > FLICK_SPEED
    if (allowClose && (current.offset > height * CLOSE_SHARE || flick)) onClose()
    else settle(current.offset)
  }
  return {
    onPointerDown: (event) => {
      if (!enabled || drag.current !== null || event.pointerType === "mouse" || event.button !== 0)
        return
      drag.current = {
        id: event.pointerId,
        y: event.clientY,
        offset: 0,
        lastY: event.clientY,
        lastTime: event.timeStamp,
        speed: 0,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove: (event) => {
      const current = drag.current
      const element = target.current
      if (current === null || current.id !== event.pointerId || element === null) return
      const elapsed = Math.max(1, event.timeStamp - current.lastTime)
      current.speed = (event.clientY - current.lastY) / elapsed
      current.lastY = event.clientY
      current.lastTime = event.timeStamp
      current.offset = resisted(event.clientY - current.y)
      element.style.transform = `translateY(${current.offset}px)`
    },
    onPointerUp: (event) => end(event, true),
    onPointerCancel: (event) => end(event, false),
  }
}
