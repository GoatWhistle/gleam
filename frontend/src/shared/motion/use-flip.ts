import { type RefObject, useLayoutEffect, useRef } from "react"
import { motionMs, readEasing } from "./css-tokens"
import { prefersReducedMotion } from "./use-reduced-motion"

interface Point {
  readonly x: number
  readonly y: number
}

const KEY_ATTRIBUTE = "data-flip-key"

export function useFlip(container: RefObject<HTMLElement | null>, version: string): void {
  const positions = useRef(new Map<string, Point>())
  useLayoutEffect(() => {
    const root = container.current
    if (root === null || version === "") return
    const base = root.getBoundingClientRect()
    const still = prefersReducedMotion()
    const timing = { duration: motionMs("--dur-panel"), easing: readEasing("--ease-out") }
    const next = new Map<string, Point>()
    for (const item of root.querySelectorAll<HTMLElement>(`[${KEY_ATTRIBUTE}]`)) {
      const key = item.getAttribute(KEY_ATTRIBUTE) ?? ""
      const rect = item.getBoundingClientRect()
      const point = { x: rect.left - base.left, y: rect.top - base.top }
      const previous = positions.current.get(key)
      next.set(key, point)
      if (still || previous === undefined) continue
      const dx = previous.x - point.x
      const dy = previous.y - point.y
      if (dx === 0 && dy === 0) continue
      item.animate(
        [{ transform: `translate(${dx.toString()}px, ${dy.toString()}px)` }, { transform: "none" }],
        timing,
      )
    }
    positions.current = next
  }, [container, version])
}
