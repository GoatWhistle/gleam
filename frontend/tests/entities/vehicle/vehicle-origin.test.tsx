import { describe, expect, it } from "vitest"
import {
  ORIGIN_PATH,
  originHref,
  readVehicleOrigin,
  rememberVehicleOrigin,
} from "@/entities/vehicle/vehicle-origin"

describe("vehicle origin", () => {
  it("falls back to the garage and remembers the fleet for the tab session", () => {
    sessionStorage.clear()
    expect(readVehicleOrigin()).toBe("garage")
    rememberVehicleOrigin("fleet")
    expect(readVehicleOrigin()).toBe("fleet")
    expect(ORIGIN_PATH[readVehicleOrigin()]).toBe("/fleet")
    rememberVehicleOrigin("garage")
    expect(ORIGIN_PATH[readVehicleOrigin()]).toBe("/")
    sessionStorage.clear()
  })

  it("returns to the fleet with the same vehicle selected", () => {
    expect(originHref("fleet", "A001MC178")).toBe("/fleet?vehicle=A001MC178")
    expect(originHref("garage", "A001MC178")).toBe("/")
  })
})
