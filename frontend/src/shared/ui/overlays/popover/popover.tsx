import { clsx } from "clsx"
import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { useLatched, usePresence } from "../../../motion"
import styles from "./popover.module.css"

const PANEL_ESTIMATE = 360
const FOCUSABLE = "input, button, [href], [tabindex]:not([tabindex='-1'])"

export interface PopoverTriggerProps {
  readonly ref: Ref<HTMLButtonElement>
  readonly "aria-expanded": boolean
  readonly "aria-controls": string | undefined
  readonly "aria-haspopup": "dialog"
  readonly onClick: () => void
}

interface Placement {
  readonly side: "top" | "bottom"
  readonly align: "start" | "end"
  readonly style: CSSProperties
}

function placementOf(trigger: HTMLElement): Placement {
  const rect = trigger.getBoundingClientRect()
  return {
    side: window.innerHeight - rect.bottom < PANEL_ESTIMATE ? "top" : "bottom",
    align: rect.left > window.innerWidth / 2 ? "end" : "start",
    style: {
      "--layer-top": `${rect.bottom.toString()}px`,
      "--layer-bottom": `${(window.innerHeight - rect.top).toString()}px`,
      "--layer-left": `${rect.left.toString()}px`,
      "--layer-right": `${(window.innerWidth - rect.right).toString()}px`,
    } as CSSProperties,
  }
}

interface PopoverProps {
  readonly label: string
  readonly trigger: (props: PopoverTriggerProps) => ReactNode
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function Popover({ label, trigger, className, children }: PopoverProps) {
  const id = useId()
  const anchor = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const open = placement !== null
  const presence = usePresence(open, "--dur-fast-exit")
  const shown = useLatched(placement, open)
  const close = useCallback((restore: boolean) => {
    setPlacement(null)
    if (restore) anchor.current?.focus()
  }, [])
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !anchor.current?.contains(target)) close(false)
    }
    const dismiss = () => close(false)
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      close(true)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", onEscape)
    window.addEventListener("resize", dismiss)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", onEscape)
      window.removeEventListener("resize", dismiss)
    }
  }, [open, close])
  return (
    <>
      {trigger({
        ref: anchor,
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
        "aria-haspopup": "dialog",
        onClick: () =>
          open ? close(true) : setPlacement(placementOf(anchor.current ?? document.body)),
      })}
      {presence.mounted && shown !== null
        ? createPortal(
            <div
              ref={panel}
              id={id}
              role="dialog"
              aria-label={label}
              className={clsx(styles.panel, className)}
              data-state={presence.state}
              data-side={shown.side}
              data-align={shown.align}
              style={shown.style}
              onAnimationEnd={presence.onAnimationEnd}
            >
              {children}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
