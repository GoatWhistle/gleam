import { describe, expect, it } from "vitest"
import { fuelKind, vehicleBody, vehicleName } from "@/entities/vehicle/vehicle-terms"
import ru from "@/shared/i18n/locales/ru/vehicle.json"

describe("vehicle terms", () => {
  it.each([
    [ru.term.body.truck, "truck"],
    [ru.term.body.bus, "bus"],
    [ru.term.body.offroad, "offroad"],
    [`  ${ru.term.body.bus.toUpperCase()} `, "bus"],
  ])("classifies the customer vehicle type %s", (value, expected) => {
    expect(vehicleBody(value)).toBe(expected)
  })

  it("leaves an unknown vehicle type unclassified", () => {
    expect(vehicleBody("tractor")).toBeNull()
  })

  it("reads the fuel from the customer data", () => {
    expect(fuelKind(ru.term.fuel.diesel)).toBe("diesel")
    expect(fuelKind(ru.term.fuel.petrol)).toBe("petrol")
    expect(fuelKind("hydrogen")).toBeNull()
  })

  it("names a vehicle by its model and falls back to the make", () => {
    expect(vehicleName({ make: "MAZ", model: "MAZ-5337" })).toBe("MAZ-5337")
    expect(vehicleName({ make: "MAZ", model: null })).toBe("MAZ")
  })
})
