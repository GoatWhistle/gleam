import { describe, expect, it } from "vitest"
import { BANK_TILT, engineFrame, PITCH } from "@/entities/scene3d/engine-scene/engine-frame"
import { engineSpec } from "@/entities/scene3d/engine-scene/engine-specs"
import ru from "@/shared/i18n/locales/ru/vehicle.json"

const ENGINES = ru.term.engine

function cylinders(model: string): number {
  return engineFrame(engineSpec(model)).banks.reduce((sum, bank) => sum + bank.cylinders.length, 0)
}

describe("engine frame", () => {
  it.each([
    [ENGINES.zmz40905, 4, 1],
    [ENGINES.zmz5234, 8, 2],
    [ENGINES.yamz236m2, 6, 2],
    [ENGINES.yamz536, 6, 1],
  ])("lays out %s with %i cylinders in %i banks", (model, count, banks) => {
    expect(cylinders(model)).toBe(count)
    expect(engineFrame(engineSpec(model)).banks).toHaveLength(banks)
  })

  it("opens the v banks at ninety degrees and staggers them by half a pitch", () => {
    const [left, right] = engineFrame(engineSpec(ENGINES.zmz5234)).banks
    expect(left?.tilt).toBe(BANK_TILT)
    expect(right?.tilt).toBe(-BANK_TILT)
    expect(Math.abs((right?.cylinders[0] ?? 0) - (left?.cylinders[0] ?? 0))).toBeCloseTo(PITCH / 2)
  })

  it("keeps the cylinders inside the block", () => {
    for (const model of Object.values(ENGINES)) {
      const frame = engineFrame(engineSpec(model))
      const all = frame.banks.flatMap((bank) => bank.cylinders)
      expect(Math.min(...all)).toBeGreaterThan(frame.front)
      expect(Math.max(...all)).toBeLessThan(frame.rear)
    }
  })

  it("shrinks only an engine longer than the bay", () => {
    expect(engineFrame(engineSpec(ENGINES.zmz40905)).fit).toBe(1)
    expect(engineFrame(engineSpec(ENGINES.yamz236m2)).fit).toBe(1)
    expect(engineFrame(engineSpec(ENGINES.yamz536)).fit).toBeLessThan(1)
  })
})
