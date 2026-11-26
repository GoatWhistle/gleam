import { useEffect, useRef } from "react"
import { useLocation } from "react-router"

export function useRouteFocus(): void {
  const { pathname } = useLocation()
  const previous = useRef<string | null>(null)
  useEffect(() => {
    const changed = previous.current !== null && previous.current !== pathname
    previous.current = pathname
    if (!changed) return
    const frame = window.requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>("#main h1")
      const target = heading ?? document.getElementById("main")
      if (target) {
        target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname])
}
