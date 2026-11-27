export type EnginePart =
  | "radiator"
  | "belt"
  | "alternator"
  | "timing"
  | "block"
  | "head"
  | "intake"
  | "fuel"
  | "pan"
  | "compressor"
  | "turbo"
  | "clutch"
  | "gearbox"

export type Vector = readonly [number, number, number]

export const FAULT_PART: Readonly<Record<string, EnginePart>> = {
  F01: "head",
  F02: "pan",
  F03: "radiator",
  F04: "belt",
  F05: "alternator",
  F06: "clutch",
  F07: "gearbox",
  F08: "fuel",
  F09: "turbo",
  F10: "compressor",
  F11: "turbo",
  F12: "head",
  F13: "fuel",
  F14: "timing",
}

export const PART_OFFSET: Readonly<Record<EnginePart, Vector>> = {
  block: [0, 0, 0],
  head: [0, 0.9, 0],
  intake: [0, 0.45, 0.75],
  pan: [0, -0.75, 0],
  timing: [-0.6, 0, 0],
  belt: [-1.05, 0, 0],
  alternator: [-0.85, 0.5, 0.55],
  radiator: [-1.5, 0, 0],
  turbo: [0.4, 0.3, -0.8],
  fuel: [0, -0.3, 0.8],
  compressor: [0.4, -0.4, 0.75],
  clutch: [0.65, 0, 0],
  gearbox: [1.35, 0, 0],
}

export function faultPart(code: string | null | undefined): EnginePart | null {
  if (code === null || code === undefined) return null
  return FAULT_PART[code] ?? null
}
