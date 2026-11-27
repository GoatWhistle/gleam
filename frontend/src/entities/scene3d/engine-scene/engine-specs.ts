import { type MessageKey, matchDataTerm } from "@/shared/i18n"

export type EngineLayout = "inline" | "vee"
export type EngineIgnition = "spark" | "compression"
export type EngineUnit = "turbo" | "egr" | "compressor" | "steering"

type EngineModel = "zmz40904" | "zmz40905" | "zmz5234" | "yamz236m2" | "yamz536"

export interface EngineSpec {
  readonly layout: EngineLayout
  readonly cylinders: number
  readonly ignition: EngineIgnition
  readonly units: readonly EngineUnit[]
}

const ENGINE_TERMS: Readonly<Record<EngineModel, MessageKey>> = {
  zmz40904: "vehicle:term.engine.zmz40904",
  zmz40905: "vehicle:term.engine.zmz40905",
  zmz5234: "vehicle:term.engine.zmz5234",
  yamz236m2: "vehicle:term.engine.yamz236m2",
  yamz536: "vehicle:term.engine.yamz536",
}

const ZMZ_409: EngineSpec = {
  layout: "inline",
  cylinders: 4,
  ignition: "spark",
  units: ["steering"],
}

const SPECS: Readonly<Record<EngineModel, EngineSpec>> = {
  zmz40904: ZMZ_409,
  zmz40905: ZMZ_409,
  zmz5234: { layout: "vee", cylinders: 8, ignition: "spark", units: ["egr"] },
  yamz236m2: { layout: "vee", cylinders: 6, ignition: "compression", units: ["compressor"] },
  yamz536: {
    layout: "inline",
    cylinders: 6,
    ignition: "compression",
    units: ["turbo", "egr", "compressor", "steering"],
  },
}

export const PLAIN_ENGINE: EngineSpec = {
  layout: "inline",
  cylinders: 4,
  ignition: "spark",
  units: [],
}

export function engineSpec(engineModel: string | null | undefined): EngineSpec {
  if (engineModel === null || engineModel === undefined) return PLAIN_ENGINE
  const model = matchDataTerm(ENGINE_TERMS, engineModel)
  return model === null ? PLAIN_ENGINE : SPECS[model]
}
