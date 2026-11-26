import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import type { TicketDraft, Urgency } from "@/entities/vehicle"
import { UrgencyChoice } from "@/features/ticket/urgency-choice/urgency-choice"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import ticket from "@/shared/i18n/locales/ru/ticket.json"
import vehicle from "@/shared/i18n/locales/ru/vehicle.json"

const draft = { urgency: "high", urgency_reasons: ["rising_score"] } as unknown as TicketDraft

function Probe() {
  const [value, setValue] = useState<Urgency>(draft.urgency)
  return (
    <LocaleProvider instance={createI18n("ru")}>
      <UrgencyChoice draft={draft} value={value} onChange={setValue} />
      <span data-testid="chosen">{value}</span>
    </LocaleProvider>
  )
}

describe("UrgencyChoice", () => {
  it("starts from the agent suggestion and marks a different choice", async () => {
    render(<Probe />)
    const high = screen.getByRole("radio", { name: new RegExp(vehicle.urgency.high) })
    expect((high as HTMLInputElement).checked).toBe(true)
    expect(high.closest("label")?.textContent).toContain(ticket.suggested)
    expect(screen.getByText(vehicle.urgencyMeaning.low)).toBeTruthy()
    expect(screen.queryByRole("status")).toBeNull()
    await userEvent.click(screen.getByRole("radio", { name: new RegExp(vehicle.urgency.low) }))
    expect(screen.getByTestId("chosen").textContent).toBe("low")
    expect(screen.getByRole("status").textContent).toContain(vehicle.urgency.high)
    expect(screen.getByText(vehicle.urgencyReason.rising_score)).toBeTruthy()
  })
})
