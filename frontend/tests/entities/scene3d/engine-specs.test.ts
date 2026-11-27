import { describe, expect, it } from "vitest"
import { engineSpec, PLAIN_ENGINE } from "@/entities/scene3d/engine-scene/engine-specs"
import ru from "@/shared/i18n/locales/ru/vehicle.json"

const ENGINES = ru.term.engine

describe("engine specs", () => {
  it.each([
    [ENGINES.zmz40904, "inline", 4, "spark", ["steering"]],
    [ENGINES.zmz40905, "inline", 4, "spark", ["steering"]],
    [ENGINES.zmz5234, "vee", 8, "spark", ["egr"]],
    [ENGINES.yamz236m2, "vee", 6, "compression", ["compressor"]],
    [ENGINES.yamz536, "inline", 6, "compression", ["turbo", "egr", "compressor", "steering"]],
  ])("reads %s from the vehicle card", (model, layout, cylinders, ignition, units) => {
    expect(engineSpec(model)).toEqual({ layout, cylinders, ignition, units })
  })

  it("ignores case and spacing in the customer data", () => {
    expect(engineSpec(`  ${ENGINES.yamz536.toLowerCase()} `).cylinders).toBe(6)
  })

  it("draws a plain engine for an unknown or missing model", () => {
    expect(engineSpec("D-245")).toBe(PLAIN_ENGINE)
    expect(engineSpec(null)).toBe(PLAIN_ENGINE)
    expect(PLAIN_ENGINE.units).toHaveLength(0)
  })
})
