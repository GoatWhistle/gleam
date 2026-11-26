import { describe, expect, it } from "vitest"
import { routeMotion } from "@/app/root-layout/route-motion"

describe("route motion", () => {
  it.each([
    ["/", "/vehicles/camry", "push"],
    ["/vehicles/camry", "/", "pop"],
    ["/vehicles/camry", "/vehicles/camry/scanner", "present"],
    ["/vehicles/camry/order", "/vehicles/camry", "dismiss"],
    ["/vehicles/camry/scanner", "/vehicles/camry/order", "replace"],
    ["/vehicles/camry", "/vehicles/rio", "replace"],
    ["/", "/diagnostics", "push"],
    ["/diagnostics/order", "/diagnostics", "dismiss"],
    ["/diagnostics", "/diagnostics/scanner", "present"],
    ["/diagnostics", "/inspection", "present"],
    ["/inspection", "/diagnostics", "dismiss"],
    ["/vehicles/rio", "/vehicles/rio/camera", "present"],
    ["/unknown", "/", "replace"],
  ])("selects the animation for %s to %s", (previous, next, kind) => {
    expect(routeMotion(previous, next)).toBe(kind)
  })
})
