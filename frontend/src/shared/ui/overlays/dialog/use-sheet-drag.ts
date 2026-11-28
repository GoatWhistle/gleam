import { type PointerEvent, type RefObject, useRef } from "react"
import { motionMs, readEasing } from "../../../motion"

const CLOSE_SHARE = 0.25
const FLICK_SPEED = 0.5
const FLICK_WINDOW = 80
const SLOP = 10
const RESISTANCE = 2

interface Drag {
  readonly id: number
  readonly y: number
  offset: number
  moving: boolean
  lastY: number
  lastTime: number
  speed: number
}

function resisted(distance: number): number {
  return distance >= 0 ? distance : -Math.sqrt(-distance) * RESISTANCE
}

function onControl(target: EventTarget): boolean {
  return target instanceof Element && target.closest("button, a, input, textarea") !== null
}

export interface SheetDrag {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void
  readonly onLostPointerCapture: (event: PointerEvent<HTMLElement>) => void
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
    if (current === null || current.id !== event.pointerId) return
    drag.current = null
    if (!current.moving) return
    const height = target.current?.offsetHeight ?? 0
    const recent = event.timeStamp - current.lastTime <= FLICK_WINDOW
    const flick = current.offset > 0 && recent && current.speed > FLICK_SPEED
    if (allowClose && (current.offset > height * CLOSE_SHARE || flick)) onClose()
    else settle(current.offset)
  }
  return {
    onPointerDown: (event) => {
      if (!enabled || event.pointerType === "mouse" || event.button !== 0) return
      if (drag.current !== null || onControl(event.target)) return
      drag.current = {
        id: event.pointerId,
        y: event.clientY,
        offset: 0,
        moving: false,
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
      const distance = event.clientY - current.y
      if (!current.moving && Math.abs(distance) < SLOP) return
      current.moving = true
      const elapsed = Math.max(1, event.timeStamp - current.lastTime)
      current.speed = (event.clientY - current.lastY) / elapsed
      current.lastY = event.clientY
      current.lastTime = event.timeStamp
      current.offset = resisted(distance)
      element.style.transform = `translateY(${current.offset}px)`
    },
    onPointerUp: (event) => end(event, true),
    onPointerCancel: (event) => end(event, false),
    onLostPointerCapture: (event) => end(event, false),
  }
}
