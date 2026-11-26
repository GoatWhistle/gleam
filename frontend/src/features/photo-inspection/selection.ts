export interface Region {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

type Corner = "nw" | "ne" | "sw" | "se"
export type Gesture = Corner | "move" | "draw"
export const CORNERS: readonly Corner[] = ["nw", "ne", "sw", "se"]
export const DEFAULT_REGION: Region = { x: 0.43, y: 0.3, w: 0.32, h: 0.31 }

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function moveRegion(r: Region, dx: number, dy: number): Region {
  return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) }
}

export function scaleRegion(r: Region, factor: number): Region {
  const w = clamp(r.w * factor, 0.08, 1)
  const h = clamp(r.h * factor, 0.08, 1)
  return moveRegion({ x: r.x, y: r.y, w, h }, (r.w - w) / 2, (r.h - h) / 2)
}

export function resizeRegion(r: Region, corner: Corner, dx: number, dy: number): Region {
  const left = corner.endsWith("w") ? clamp(r.x + dx, 0, r.x + r.w - 0.08) : r.x
  const top = corner.startsWith("n") ? clamp(r.y + dy, 0, r.y + r.h - 0.08) : r.y
  const right = corner.endsWith("e") ? clamp(r.x + r.w + dx, r.x + 0.08, 1) : r.x + r.w
  const bottom = corner.startsWith("s") ? clamp(r.y + r.h + dy, r.y + 0.08, 1) : r.y + r.h
  return { x: left, y: top, w: right - left, h: bottom - top }
}

export function drawnRegion(ax: number, ay: number, bx: number, by: number): Region {
  const w = clamp(Math.abs(ax - bx), 0.08, 1)
  const h = clamp(Math.abs(ay - by), 0.08, 1)
  return { x: clamp(Math.min(ax, bx), 0, 1 - w), y: clamp(Math.min(ay, by), 0, 1 - h), w, h }
}

export function cropPixels(r: Region, width: number, height: number) {
  const x = clamp(Math.round(r.x * width), 0, width - 1)
  const y = clamp(Math.round(r.y * height), 0, height - 1)
  const w = clamp(Math.round((r.x + r.w) * width) - x, 1, width - x)
  const h = clamp(Math.round((r.y + r.h) * height) - y, 1, height - y)
  return { x, y, w, h }
}
