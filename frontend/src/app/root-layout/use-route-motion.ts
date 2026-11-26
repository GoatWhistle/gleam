import { useEffect, useLayoutEffect, useRef } from "react"
import { useLocation, useViewTransitionState } from "react-router"
import { prefersReducedMotion } from "@/shared/motion"
import { routeMotion } from "./route-motion"

export function useRouteMotion() {
  const { pathname } = useLocation()
  const transitioning = useViewTransitionState(pathname)
  const previous = useRef(pathname)
  const keyboard = useRef(false)
  const surface = useRef<HTMLElement>(null)
  useEffect(() => {
    const onKey = () => {
      keyboard.current = true
    }
    const onPointer = () => {
      keyboard.current = false
    }
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointerdown", onPointer, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointerdown", onPointer, true)
    }
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    const screen = surface.current
    if (!screen) return
    const changed = previous.current !== pathname
    const instant = keyboard.current || prefersReducedMotion()
    const kind = changed && !instant ? routeMotion(previous.current, pathname) : "instant"
    previous.current = pathname
    if (transitioning) root.dataset.screenMotion = kind
    else if (kind !== "instant") {
      delete screen.dataset.screenEnter
      screen.getBoundingClientRect()
      screen.dataset.screenEnter = kind
    }
    return () => {
      delete root.dataset.screenMotion
      delete screen.dataset.screenEnter
    }
  }, [pathname, transitioning])
  return { surface, transitioning }
}
