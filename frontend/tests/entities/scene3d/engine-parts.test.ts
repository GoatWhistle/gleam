import { describe, expect, it } from "vitest"
import { FAULT_PART, faultPart } from "@/entities/scene3d/engine-scene/engine-parts"

describe("engine parts", () => {
  it("maps every fault type of the fleet to a unit on the diagram", () => {
    const codes = Array.from(
      { length: 14 },
      (_, index) => `F${(index + 1).toString().padStart(2, "0")}`,
    )
    expect(codes.every((code) => faultPart(code) !== null)).toBe(true)
    expect(Object.keys(FAULT_PART)).toHaveLength(14)
  })

  it("leaves the diagram calm for an unknown or missing code", () => {
    expect(faultPart("F99")).toBeNull()
    expect(faultPart(null)).toBeNull()
    expect(faultPart("F01")).toBe("head")
  })
})
