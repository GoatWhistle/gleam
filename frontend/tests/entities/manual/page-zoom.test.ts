import { describe, expect, it } from "vitest"
import {
  clampScale,
  keyScale,
  MAX_SCALE,
  MIN_SCALE,
  wheelScale,
} from "@/entities/manual/page-stack/page-zoom"

describe("page zoom", () => {
  it("keeps the scale inside its bounds", () => {
    expect(clampScale(10)).toBe(MAX_SCALE)
    expect(clampScale(0.1)).toBe(MIN_SCALE)
    expect(clampScale(1.23456)).toBe(1.235)
  })

  it("zooms in on a pinch out and out on a pinch in", () => {
    expect(wheelScale(1, -10, 0)).toBeGreaterThan(1)
    expect(wheelScale(1, 10, 0)).toBeLessThan(1)
  })

  it("limits one mouse wheel notch to a moderate step", () => {
    const step = wheelScale(1, -100, 0)
    expect(step).toBe(wheelScale(1, -40, 0))
    expect(step).toBeLessThan(1.6)
    expect(wheelScale(1, -3, 1)).toBe(step)
  })

  it("maps control plus, minus and zero to zoom steps", () => {
    expect(keyScale(1, "Equal")).toBe(1.25)
    expect(keyScale(1, "NumpadAdd")).toBe(1.25)
    expect(keyScale(1.25, "Minus")).toBe(1)
    expect(keyScale(2.5, "Digit0")).toBe(1)
    expect(keyScale(1, "KeyA")).toBeNull()
  })
})
