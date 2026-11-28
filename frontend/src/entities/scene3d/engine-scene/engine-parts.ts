import type { EngineSpec, EngineUnit } from "./engine-specs"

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
  | "clutch"
  | "gearbox"
  | EngineUnit

const BASE_PARTS: readonly EnginePart[] = [
  "radiator",
  "belt",
  "alternator",
  "timing",
  "block",
  "head",
  "intake",
  "exhaust",
  "fuel",
  "pan",
  "clutch",
  "gearbox",
]

export const FAULT_PARTS: Readonly<Record<string, readonly EnginePart[]>> = {
  F01: ["head"],
  F02: ["pan"],
  F03: ["radiator"],
  F04: ["belt"],
  F05: ["alternator"],
  F06: ["clutch"],
  F07: ["gearbox"],
  F08: ["fuel"],
  F09: ["turbo"],
  F10: ["compressor", "steering"],
  F11: ["egr"],
  F12: ["head"],
  F13: ["fuel"],
  F14: ["timing"],
}

export function drawnParts(engine: EngineSpec): ReadonlySet<EnginePart> {
  return new Set<EnginePart>([...BASE_PARTS, ...engine.units])
}

export function faultPart(code: string | null | undefined, engine: EngineSpec): EnginePart | null {
  if (code === null || code === undefined) return null
  const drawn = drawnParts(engine)
  return FAULT_PARTS[code]?.find((part) => drawn.has(part)) ?? null
}
