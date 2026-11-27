import { type RefObject, useEffect } from "react"

type ZoomTo = (scale: number, x?: number, y?: number) => void

interface Span {
  readonly distance: number
  readonly x: number
  readonly y: number
}

interface GestureLike extends UIEvent {
  readonly scale: number
  readonly clientX: number
  readonly clientY: number
}

function spanOf(touches: TouchList): Span | null {
  const first = touches.item(0)
  const second = touches.item(1)
  if (first === null || second === null) return null
  return {
    distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
  }
}

function useTouchPinch(
  scroller: HTMLElement | null,
  current: RefObject<number>,
  zoomTo: ZoomTo,
): void {
  useEffect(() => {
    if (scroller === null) return
    let start: { readonly distance: number; readonly scale: number } | null = null
    const onStart = (event: TouchEvent) => {
      const span = event.touches.length === 2 ? spanOf(event.touches) : null
      start =
        span === null || span.distance === 0
          ? null
          : { distance: span.distance, scale: current.current }
    }
    const onMove = (event: TouchEvent) => {
      const span = start === null ? null : spanOf(event.touches)
      if (start === null || span === null) return
      event.preventDefault()
      zoomTo((start.scale * span.distance) / start.distance, span.x, span.y)
    }
    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) start = null
    }
    scroller.addEventListener("touchstart", onStart, { passive: true })
    scroller.addEventListener("touchmove", onMove, { passive: false })
    scroller.addEventListener("touchend", onEnd)
    scroller.addEventListener("touchcancel", onEnd)
    return () => {
      scroller.removeEventListener("touchstart", onStart)
      scroller.removeEventListener("touchmove", onMove)
      scroller.removeEventListener("touchend", onEnd)
      scroller.removeEventListener("touchcancel", onEnd)
    }
  }, [scroller, current, zoomTo])
}

function useGesturePinch(
  scroller: HTMLElement | null,
  current: RefObject<number>,
  zoomTo: ZoomTo,
): void {
  useEffect(() => {
    if (scroller === null) return
    let base = current.current
    const onStart = (event: Event) => {
      event.preventDefault()
      base = current.current
    }
    const onChange = (event: Event) => {
      event.preventDefault()
      const gesture = event as GestureLike
      zoomTo(base * gesture.scale, gesture.clientX, gesture.clientY)
    }
    window.addEventListener("gesturestart", onStart)
    window.addEventListener("gesturechange", onChange)
    return () => {
      window.removeEventListener("gesturestart", onStart)
      window.removeEventListener("gesturechange", onChange)
    }
  }, [scroller, current, zoomTo])
}

export function usePinch(
  scroller: HTMLElement | null,
  current: RefObject<number>,
  zoomTo: ZoomTo,
): void {
  useTouchPinch(scroller, current, zoomTo)
  useGesturePinch(scroller, current, zoomTo)
}
