import { describe, expect, it } from "vitest"
import { routeMotion } from "@/app/root-layout/route-motion"

describe("route motion", () => {
  it.each([
    ["/", "/vehicles/M333YK47", "push"],
    ["/vehicles/M333YK47", "/", "pop"],
    ["/vehicles/M333YK47", "/vehicles/M333YK47/order", "instant"],
    ["/vehicles/M333YK47/order", "/vehicles/M333YK47", "instant"],
    ["/vehicles/M333YK47", "/vehicles/M333YK47/checks", "replace"],
    ["/vehicles/M333YK47/checks", "/vehicles/M333YK47", "replace"],
    ["/vehicles/M333YK47", "/vehicles/B418HK98", "replace"],
    ["/", "/inspection", "present"],
    ["/inspection", "/", "dismiss"],
    ["/vehicles/M333YK47", "/vehicles/M333YK47/camera", "present"],
    ["/vehicles/M333YK47/camera", "/vehicles/M333YK47", "dismiss"],
    ["/fleet", "/vehicles/B418HK98/checks", "push"],
    ["/vehicles/B418HK98/checks", "/fleet", "pop"],
    ["/", "/fleet", "replace"],
    ["/fleet", "/inspection", "present"],
    ["/unknown", "/", "replace"],
  ])("selects the animation for %s to %s", (previous, next, kind) => {
    expect(routeMotion(previous, next)).toBe(kind)
  })
})
