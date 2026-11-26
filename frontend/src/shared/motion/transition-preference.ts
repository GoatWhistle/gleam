import { flushSync } from "react-dom"
import { prefersReducedMotion } from "./use-reduced-motion"

type Preference = "theme" | "locale"
let current: ViewTransition | undefined

function setRevealOrigin(root: HTMLElement, trigger: HTMLElement) {
  const bounds = trigger.getBoundingClientRect()
  const x = bounds.left + bounds.width / 2
  const y = bounds.top + bounds.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.style.setProperty("--reveal-x", `${x}px`)
  root.style.setProperty("--reveal-y", `${y}px`)
  root.style.setProperty("--reveal-radius", `${radius}px`)
}

export function transitionPreference(
  kind: Preference,
  trigger: HTMLElement,
  fromPointer: boolean,
  update: () => void,
) {
  current?.skipTransition()
  if (!fromPointer || prefersReducedMotion() || !document.startViewTransition || document.hidden) {
    update()
    return
  }
  const root = document.documentElement
  root.dataset.preference = kind
  if (kind === "theme") setRevealOrigin(root, trigger)
  const transition = document.startViewTransition(() => flushSync(update))
  current = transition
  const clear = () => {
    if (current !== transition) return
    current = undefined
    delete root.dataset.preference
    root.style.removeProperty("--reveal-x")
    root.style.removeProperty("--reveal-y")
    root.style.removeProperty("--reveal-radius")
  }
  transition.finished.then(clear, clear)
}
