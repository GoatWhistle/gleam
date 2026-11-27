import { describe, expect, it } from "vitest"
import { explodeAt, glowAt } from "@/entities/scene3d/engine-scene/engine-motion"

const TIMING = { rest: 1, travel: 2, hold: 3 }

describe("engine motion", () => {
  it("rests, explodes, holds and assembles again in a loop", () => {
    expect(explodeAt(0.5, TIMING)).toBe(0)
    expect(explodeAt(2, TIMING)).toBeCloseTo(0.5)
    expect(explodeAt(4.5, TIMING)).toBe(1)
    expect(explodeAt(7, TIMING)).toBeCloseTo(0.5)
    expect(explodeAt(8.5, TIMING)).toBe(0)
    expect(explodeAt(9 + 4.5, TIMING)).toBe(1)
  })

  it("keeps the glow between zero and one", () => {
    const values = [0, 0.3, 0.9, 1.4].map((seconds) => glowAt(seconds, 1.8))
    expect(values.every((value) => value >= 0 && value <= 1)).toBe(true)
  })
})
