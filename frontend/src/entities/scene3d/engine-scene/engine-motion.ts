export interface ExplodeTiming {
  readonly rest: number
  readonly travel: number
  readonly hold: number
}

const SPIN_TURN = 2 * Math.PI

export function easeInOut(value: number): number {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2
}

export function explodeAt(seconds: number, timing: ExplodeTiming): number {
  const { rest, travel, hold } = timing
  const cycle = 2 * (rest + travel + hold) - hold
  if (cycle <= 0) return 1
  const at = ((seconds % cycle) + cycle) % cycle
  if (at < rest) return 0
  if (at < rest + travel) return easeInOut((at - rest) / travel)
  if (at < rest + travel + hold) return 1
  if (at < rest + 2 * travel + hold) return 1 - easeInOut((at - rest - travel - hold) / travel)
  return 0
}

export function glowAt(seconds: number, period: number): number {
  if (period <= 0) return 1
  return 0.5 + 0.5 * Math.sin((seconds / period) * SPIN_TURN)
}
