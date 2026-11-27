import type { EngineSpec } from "./engine-specs"

export const PITCH = 0.52
export const BANK_TILT = Math.PI / 4
const END_MARGIN = 0.32
const DRIVE_SPAN = 3.1
const REFERENCE_SPAN = 5.5

export interface EngineBank {
  readonly tilt: number
  readonly shift: number
  readonly cylinders: readonly number[]
}

export interface EngineFrame {
  readonly vee: boolean
  readonly length: number
  readonly front: number
  readonly rear: number
  readonly banks: readonly EngineBank[]
  readonly fit: number
}

function row(count: number, shift: number): number[] {
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * PITCH + shift)
}

function bank(tilt: number, shift: number, count: number): EngineBank {
  return { tilt, shift, cylinders: row(count, shift) }
}

export function engineFrame(spec: EngineSpec): EngineFrame {
  const vee = spec.layout === "vee"
  const perBank = vee ? Math.ceil(spec.cylinders / 2) : spec.cylinders
  const stagger = vee ? PITCH / 4 : 0
  const length = perBank * PITCH + END_MARGIN + 2 * stagger
  const banks = vee
    ? [bank(BANK_TILT, -stagger, perBank), bank(-BANK_TILT, stagger, perBank)]
    : [bank(0, 0, perBank)]
  return {
    vee,
    length,
    front: -length / 2,
    rear: length / 2,
    banks,
    fit: Math.min(1, REFERENCE_SPAN / (length + DRIVE_SPAN)),
  }
}
