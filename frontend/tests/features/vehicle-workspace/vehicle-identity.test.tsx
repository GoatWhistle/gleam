import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import type { VehicleDetail } from "@/entities/vehicle"
import { VehicleIdentity } from "@/features/vehicle-workspace/vehicle-identity/vehicle-identity"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import vehicleText from "@/shared/i18n/locales/en/vehicle.json"

type Ticket = VehicleDetail["tickets"][number]

function ticket(id: string, urgency: Ticket["urgency"]): Ticket {
  return {
    ticket_id: id,
    session_id: "S-1",
    created_at: "2026-11-27T10:00:00Z",
    anomaly_type: "F01",
    urgency,
  } as unknown as Ticket
}

function show(tickets: readonly Ticket[]) {
  const vehicle = {
    vehicle_id: "A001MC178",
    garage_no: "G-1",
    make: "UAZ",
    model: "Patriot",
    vehicle_type: "offroad",
    engine_model: "ZMZ-409",
    fuel: "petrol",
    latest_check: null,
    fleet_status: "normal",
    fleet_reasons: [],
    recent_scores: [],
    ticket: null,
    checks: [],
    messages: [],
    ticket_draft: null,
    tickets,
  } as unknown as VehicleDetail
  return render(
    <MemoryRouter>
      <LocaleProvider instance={createI18n("en")}>
        <VehicleIdentity vehicle={vehicle} />
      </LocaleProvider>
    </MemoryRouter>,
  )
}

describe("VehicleIdentity", () => {
  it("shows the latest maintenance ticket of the vehicle", () => {
    show([ticket("TOIR-1", "low"), ticket("TOIR-2", "high")])
    expect(screen.getByText(vehicleText.field.ticket)).toBeTruthy()
    expect(screen.getByText("TOIR-2")).toBeTruthy()
    expect(screen.queryByText("TOIR-1")).toBeNull()
  })

  it("has no ticket row before the first ticket", () => {
    show([])
    expect(screen.queryByText(vehicleText.field.ticket)).toBeNull()
  })
})
