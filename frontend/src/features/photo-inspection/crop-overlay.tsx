import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef } from "react"
import { useTranslation } from "@/shared/i18n"
import { Button } from "@/shared/ui"
import styles from "./crop-overlay.module.css"
import {
  CORNERS,
  DEFAULT_REGION,
  drawnRegion,
  type Gesture,
  moveRegion,
  type Region,
  resizeRegion,
} from "./selection"

interface CropOverlayProps {
  readonly region: Region
  readonly onChange: (region: Region) => void
}

interface Drag {
  readonly id: number
  readonly mode: Gesture
  readonly region: Region
  readonly x: number
  readonly y: number
}

function point(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return {
    x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
  }
}

function gesture(target: EventTarget): Gesture {
  if (!(target instanceof Element)) return "draw"
  const handle = target.closest<HTMLElement>("[data-corner]")?.dataset.corner
  return (
    CORNERS.find((corner) => corner === handle) ??
    (target.closest("[data-region]") ? "move" : "draw")
  )
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-0.01, 0],
  ArrowRight: [0.01, 0],
  ArrowUp: [0, -0.01],
  ArrowDown: [0, 0.01],
}

export function CropOverlay({ region, onChange }: CropOverlayProps) {
  const { t } = useTranslation()
  const drag = useRef<Drag | null>(null)
  const focusTarget = useRef<HTMLButtonElement>(null)
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    drag.current = { id: event.pointerId, region, mode: gesture(event.target), ...point(event) }
    event.currentTarget.setPointerCapture(event.pointerId)
    focusTarget.current?.focus({ preventScroll: true })
  }
  const change = (event: PointerEvent<HTMLDivElement>) => {
    const run = drag.current
    if (run?.id !== event.pointerId) return
    const { x, y } = point(event)
    const dx = x - run.x
    const dy = y - run.y
    if (run.mode === "move") onChange(moveRegion(run.region, dx, dy))
    else if (run.mode === "draw") onChange(drawnRegion(run.x, run.y, x, y))
    else onChange(resizeRegion(run.region, run.mode, dx, dy))
  }
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const run = drag.current
    if (run?.id !== event.pointerId) return
    change(event)
    const { x, y } = point(event)
    if (run.mode === "draw" && Math.abs(run.x - x) + Math.abs(run.y - y) < 0.015) {
      onChange(
        moveRegion(
          run.region,
          x - run.region.x - run.region.w / 2,
          y - run.region.y - run.region.h / 2,
        ),
      )
    }
    drag.current = null
  }
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Home") {
      event.preventDefault()
      onChange(DEFAULT_REGION)
      return
    }
    const delta = ARROWS[event.key]
    if (!delta) return
    event.preventDefault()
    onChange(event.shiftKey ? resizeRegion(region, "se", ...delta) : moveRegion(region, ...delta))
  }
  const geometry = {
    "--crop-left": `${region.x * 100}%`,
    "--crop-top": `${region.y * 100}%`,
    "--crop-right": `${(region.x + region.w) * 100}%`,
    "--crop-bottom": `${(region.y + region.h) * 100}%`,
  } as CSSProperties
  return (
    <div
      className={styles.overlay}
      style={geometry}
      onPointerDown={start}
      onPointerMove={change}
      onPointerUp={end}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      role="presentation"
    >
      <Button
        ref={focusTarget}
        className={styles.input}
        variant="ghost"
        aria-label={t("inspection:region")}
        aria-describedby="inspection-help"
        onKeyDown={keyDown}
        onClick={(event) => {
          if (event.detail === 0) onChange(DEFAULT_REGION)
        }}
      >
        <span className={styles.region} data-region="">
          {CORNERS.map((corner) => (
            <span aria-hidden="true" key={corner} data-corner={corner} className={styles.handle} />
          ))}
        </span>
      </Button>
    </div>
  )
}
