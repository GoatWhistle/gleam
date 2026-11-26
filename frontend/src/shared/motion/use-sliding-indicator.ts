import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react"
import { motionMs, readEasing, readPixels } from "./css-tokens"
import { prefersReducedMotion } from "./use-reduced-motion"

export interface SlidingIndicator<TList extends HTMLElement> {
  readonly listRef: RefObject<TList | null>
  readonly indicatorRef: RefObject<HTMLSpanElement | null>
  readonly itemRef: (key: string) => (element: HTMLElement | null) => void
}

interface IndicatorBox {
  readonly start: number
  readonly end: number
  readonly top: number
  readonly bottom: number
}

interface Glide {
  readonly animation: Animation
  readonly from: IndicatorBox
  readonly to: IndicatorBox
}

function measureIndicator(list: HTMLElement, item: HTMLElement, block: boolean): IndicatorBox {
  const listBox = list.getBoundingClientRect()
  const itemBox = item.getBoundingClientRect()
  const start = itemBox.left - listBox.left - list.clientLeft
  const top = block ? itemBox.top - listBox.top - list.clientTop : 0
  return {
    start,
    end: list.clientWidth - start - itemBox.width,
    top,
    bottom: block ? list.clientHeight - top - itemBox.height : 0,
  }
}

export function indicatorClip(box: IndicatorBox, radius: number): string {
  return `inset(${box.top}px ${box.end}px ${box.bottom}px ${box.start}px round ${radius}px)`
}

function between(from: number, to: number, progress: number): number {
  return from + (to - from) * progress
}

export function boxAt(from: IndicatorBox, to: IndicatorBox, progress: number): IndicatorBox {
  return {
    start: between(from.start, to.start, progress),
    end: between(from.end, to.end, progress),
    top: between(from.top, to.top, progress),
    bottom: between(from.bottom, to.bottom, progress),
  }
}

function currentBox(glide: Glide | null, resting: IndicatorBox | null): IndicatorBox | null {
  if (glide === null || glide.animation.playState !== "running") return resting
  const progress = glide.animation.effect?.getComputedTiming().progress
  return typeof progress === "number" ? boxAt(glide.from, glide.to, progress) : resting
}

function sameBox(first: IndicatorBox, second: IndicatorBox): boolean {
  return (
    first.start === second.start &&
    first.end === second.end &&
    first.top === second.top &&
    first.bottom === second.bottom
  )
}

export type RadiusToken = `--radius-${string}`

export interface SlidingIndicatorOptions {
  readonly instant?: boolean
  readonly radiusToken?: RadiusToken
  readonly block?: boolean
}

export function useSlidingIndicator<TList extends HTMLElement = HTMLDivElement>(
  activeKey: string,
  { instant = false, radiusToken = "--radius-md", block = false }: SlidingIndicatorOptions = {},
): SlidingIndicator<TList> {
  const listRef = useRef<TList | null>(null)
  const indicatorRef = useRef<HTMLSpanElement | null>(null)
  const items = useRef(new Map<string, HTMLElement>())
  const resting = useRef<IndicatorBox | null>(null)
  const glide = useRef<Glide | null>(null)
  const ready = useRef(false)
  const radiusOf = useCallback(
    (indicator: HTMLElement) => readPixels(radiusToken, indicator),
    [radiusToken],
  )

  const itemRef = useCallback(
    (key: string) => (element: HTMLElement | null) => {
      if (element === null) items.current.delete(key)
      else items.current.set(key, element)
    },
    [],
  )

  useLayoutEffect(() => {
    const list = listRef.current
    const indicator = indicatorRef.current
    const item = items.current.get(activeKey)
    if (list === null || indicator === null || item === undefined) return
    const next = measureIndicator(list, item, block)
    const from = currentBox(glide.current, resting.current)
    glide.current?.animation.cancel()
    glide.current = null
    resting.current = next
    const radius = radiusOf(indicator)
    indicator.style.clipPath = indicatorClip(next, radius)
    if (from === null || sameBox(from, next) || !ready.current || instant) return
    if (prefersReducedMotion() || typeof indicator.animate !== "function") return
    const animation = indicator.animate(
      [{ clipPath: indicatorClip(from, radius) }, { clipPath: indicatorClip(next, radius) }],
      { duration: motionMs("--dur-base"), easing: readEasing("--ease-out") },
    )
    glide.current = { animation, from, to: next }
  }, [activeKey, instant, radiusOf, block])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      ready.current = true
    })
    const list = listRef.current
    if (list === null || typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(frame)
    }
    const observer = new ResizeObserver(() => {
      const indicator = indicatorRef.current
      const item = items.current.get(activeKey)
      const gliding = glide.current?.animation.playState === "running"
      if (indicator === null || item === undefined || gliding) return
      resting.current = measureIndicator(list, item, block)
      indicator.style.clipPath = indicatorClip(resting.current, radiusOf(indicator))
    })
    observer.observe(list)
    for (const element of items.current.values()) observer.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [activeKey, radiusOf, block])

  return { listRef, indicatorRef, itemRef }
}
