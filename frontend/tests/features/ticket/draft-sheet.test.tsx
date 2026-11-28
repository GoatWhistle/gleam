import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import type { TicketDraft, VehicleDetail } from "@/entities/vehicle"
import { DraftSheet } from "@/features/ticket/draft-sheet/draft-sheet"
import type { TicketFlow } from "@/features/ticket/use-ticket-flow"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import ticket from "@/shared/i18n/locales/en/ticket.json"
import vehicleText from "@/shared/i18n/locales/en/vehicle.json"

const draft = {
  anomaly_type: "F11",
  conclusion: "Suspected EGR fault",
  urgency: "high",
  urgency_reasons: ["rising_score"],
  operations: ["1 Fit the seal ring.", "2) Fit the pipe.", "Remove the gasket."],
  spare_parts: [],
  references: [],
} as unknown as TicketDraft

const flow = {
  ticket: undefined,
  urgency: null,
  chooseUrgency: () => undefined,
  warned: false,
  confirmed: false,
  acknowledge: () => undefined,
} as unknown as TicketFlow

describe("DraftSheet", () => {
  it("lists works without a second number and without the priority reasons", () => {
    render(
      <MemoryRouter>
        <LocaleProvider instance={createI18n("en")}>
          <DraftSheet
            draft={draft}
            vehicle={{ messages: [] } as unknown as VehicleDetail}
            flow={flow}
          />
        </LocaleProvider>
      </MemoryRouter>,
    )
    const works = screen.getAllByRole("listitem").map((item) => item.textContent)
    expect(works).toContain("Fit the seal ring.")
    expect(works).toContain("Fit the pipe.")
    expect(screen.getByText(ticket.review)).toBeTruthy()
    expect(screen.queryByText(vehicleText.urgencyReason.rising_score)).toBeNull()
  })
})
