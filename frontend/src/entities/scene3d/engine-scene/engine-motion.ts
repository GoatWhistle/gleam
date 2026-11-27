const SPIN_TURN = 2 * Math.PI

export function easeInOut(value: number): number {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2
}

export function glowAt(seconds: number, period: number): number {
  if (period <= 0) return 1
  return 0.5 + 0.5 * Math.sin((seconds / period) * SPIN_TURN)
}
