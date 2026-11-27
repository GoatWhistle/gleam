import { describe, expect, it } from "vitest"
import { easeInOut, glowAt } from "@/entities/scene3d/engine-scene/engine-motion"

describe("engine motion", () => {
  it("eases from rest to the end and through the middle", () => {
    expect(easeInOut(0)).toBe(0)
    expect(easeInOut(0.5)).toBeCloseTo(0.5)
    expect(easeInOut(1)).toBe(1)
  })

  it("keeps the glow between zero and one", () => {
    const values = [0, 0.3, 0.9, 1.4].map((seconds) => glowAt(seconds, 1.8))
    expect(values.every((value) => value >= 0 && value <= 1)).toBe(true)
  })
})
