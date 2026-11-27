import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { clampScale, keyScale, wheelScale } from "./page-zoom"
import { usePinch } from "./use-pinch"

const SHEET = "[data-page-sheet]"

interface Anchor {
  readonly sheet: Element
  readonly fx: number
  readonly fy: number
  readonly x: number
  readonly y: number
}

interface Zoom {
  readonly scale: number
  readonly anchor: Anchor | null
}

function gap(y: number, rect: DOMRect): number {
  if (y < rect.top) return rect.top - y
  if (y > rect.bottom) return y - rect.bottom
  return 0
}

function anchorAt(scroller: HTMLElement, x: number, y: number): Anchor | null {
  let found: Anchor | null = null
  let nearest = Number.POSITIVE_INFINITY
  for (const sheet of scroller.querySelectorAll(SHEET)) {
    const rect = sheet.getBoundingClientRect()
    const distance = gap(y, rect)
    if (rect.width === 0 || rect.height === 0 || distance >= nearest) continue
    nearest = distance
    found = {
      sheet,
      fx: (x - rect.left) / rect.width,
      fy: (y - rect.top) / rect.height,
      x,
      y,
    }
  }
  return found
}

function restore(scroller: HTMLElement, anchor: Anchor): void {
  const rect = anchor.sheet.getBoundingClientRect()
  scroller.scrollLeft += rect.left + anchor.fx * rect.width - anchor.x
  scroller.scrollTop += rect.top + anchor.fy * rect.height - anchor.y
}

export function usePageZoom(scroller: HTMLElement | null): number {
  const [zoom, setZoom] = useState<Zoom>({ scale: 1, anchor: null })
  const current = useRef(1)
  const zoomTo = useCallback(
    (next: number, x?: number, y?: number) => {
      const scale = clampScale(next)
      if (scroller === null || scale === current.current) return
      const box = scroller.getBoundingClientRect()
      const anchor = anchorAt(
        scroller,
        x ?? box.left + box.width / 2,
        y ?? box.top + box.height / 2,
      )
      current.current = scale
      setZoom({ scale, anchor })
    },
    [scroller],
  )
  useLayoutEffect(() => {
    if (scroller !== null && zoom.anchor !== null) restore(scroller, zoom.anchor)
  }, [scroller, zoom])
  useEffect(() => {
    if (scroller === null) return
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      zoomTo(
        wheelScale(current.current, event.deltaY, event.deltaMode),
        event.clientX,
        event.clientY,
      )
    }
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      const next = keyScale(current.current, event.code)
      if (next === null) return
      event.preventDefault()
      zoomTo(next)
    }
    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("keydown", onKey)
    }
  }, [scroller, zoomTo])
  usePinch(scroller, current, zoomTo)
  return zoom.scale
}
