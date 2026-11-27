export type EnginePart =
  | "radiator"
  | "belt"
  | "alternator"
  | "timing"
  | "block"
  | "head"
  | "intake"
  | "exhaust"
  | "fuel"
  | "pan"
  | "compressor"
  | "turbo"
  | "clutch"
  | "gearbox"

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

export function faultPart(code: string | null | undefined): EnginePart | null {
  if (code === null || code === undefined) return null
  return FAULT_PART[code] ?? null
}
