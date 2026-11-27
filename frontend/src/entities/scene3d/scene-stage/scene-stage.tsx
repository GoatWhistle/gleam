import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef } from "react"
import styles from "./scene-stage.module.css"

const TAP_DISTANCE = 6

interface SceneStageProps {
  readonly label: string
  readonly pressed: boolean
  readonly onToggle: () => void
  readonly onHover: (hovering: boolean) => void
  readonly children: ReactNode
}

export function SceneStage({ label, pressed, onToggle, onHover, children }: SceneStageProps) {
  const start = useRef<{ readonly x: number; readonly y: number } | null>(null)
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const origin = start.current
    start.current = null
    if (origin === null) return
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < TAP_DISTANCE) onToggle()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    onToggle()
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: the stage hosts a draggable WebGL canvas that a native button would swallow
    <div
      className={styles.stage}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onHover(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") onHover(false)
      }}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerUp={onPointerUp}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  )
}
