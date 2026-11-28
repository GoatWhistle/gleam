import { describe, expect, it } from "vitest"
import {
  drawnParts,
  type EnginePart,
  FAULT_PARTS,
  faultPart,
} from "@/entities/scene3d/engine-scene/engine-parts"
import {
  type EngineSpec,
  engineSpec,
  PLAIN_ENGINE,
} from "@/entities/scene3d/engine-scene/engine-specs"
import ru from "@/shared/i18n/locales/ru/vehicle.json"

const ENGINES = ru.term.engine
const CODES = Array.from(
  { length: 14 },
  (_, index) => `F${(index + 1).toString().padStart(2, "0")}`,
)
const UAZ = engineSpec(ENGINES.zmz40905)
const PAZ = engineSpec(ENGINES.zmz5234)
const YAMZ_236 = engineSpec(ENGINES.yamz236m2)
const YAMZ_536 = engineSpec(ENGINES.yamz536)
const OPTIONAL: readonly EnginePart[] = ["turbo", "egr", "compressor", "steering"]

describe("engine parts", () => {
  it("knows a unit for every fault type of the customer", () => {
    expect(Object.keys(FAULT_PARTS).sort()).toEqual(CODES)
  })

  it.each([
    ["UAZ", UAZ],
    ["PAZ", PAZ],
    ["YaMZ-236", YAMZ_236],
    ["YaMZ-536", YAMZ_536],
  ])("lights only a unit drawn on the %s engine", (_, engine) => {
    const drawn = drawnParts(engine)
    for (const code of CODES) {
      const part = faultPart(code, engine)
      expect(part === null || drawn.has(part)).toBe(true)
    }
  })

  it("draws the units each manual lists and nothing else", () => {
    const extras = (engine: EngineSpec) => OPTIONAL.filter((unit) => drawnParts(engine).has(unit))
    expect(extras(UAZ)).toEqual(["steering"])
    expect(extras(PAZ)).toEqual(["egr"])
    expect(extras(YAMZ_236)).toEqual(["compressor"])
    expect(extras(YAMZ_536)).toEqual(["turbo", "egr", "compressor", "steering"])
  })

  it.each([
    ["F09", YAMZ_536, "turbo"],
    ["F09", UAZ, null],
    ["F09", PAZ, null],
    ["F11", PAZ, "egr"],
    ["F11", YAMZ_536, "egr"],
    ["F11", YAMZ_236, null],
    ["F10", YAMZ_536, "compressor"],
    ["F10", YAMZ_236, "compressor"],
    ["F10", UAZ, "steering"],
    ["F10", PAZ, null],
    ["F14", YAMZ_236, "timing"],
    ["F08", YAMZ_236, "fuel"],
  ])("lights %s on the right unit", (code, engine, expected) => {
    expect(faultPart(code, engine)).toBe(expected)
  })

  it("leaves the engine calm for an unknown or missing code", () => {
    expect(faultPart("F99", UAZ)).toBeNull()
    expect(faultPart(null, UAZ)).toBeNull()
    expect(faultPart("F01", PLAIN_ENGINE)).toBe("head")
  })
})
