export const MIN_SCALE = 0.5
export const MAX_SCALE = 3

const KEY_STEP = 1.25
const WHEEL_LIMIT = 40
const WHEEL_RATE = 0.01
const LINE_PIXELS = 16
const PAGE_PIXELS = 400

export function clampScale(scale: number): number {
  const bounded = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
  return Math.round(bounded * 1000) / 1000
}

export function wheelScale(scale: number, deltaY: number, deltaMode: number): number {
  const pixels =
    deltaMode === 1 ? deltaY * LINE_PIXELS : deltaMode === 2 ? deltaY * PAGE_PIXELS : deltaY
  const limited = Math.min(WHEEL_LIMIT, Math.max(-WHEEL_LIMIT, pixels))
  return clampScale(scale * Math.exp(-limited * WHEEL_RATE))
}

export function keyScale(scale: number, code: string): number | null {
  switch (code) {
    case "Equal":
    case "NumpadAdd":
      return clampScale(scale * KEY_STEP)
    case "Minus":
    case "NumpadSubtract":
      return clampScale(scale / KEY_STEP)
    case "Digit0":
    case "Numpad0":
      return 1
    default:
      return null
  }
}
