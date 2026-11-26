import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { UrgencySummary } from "@/entities/vehicle"
import vehicle from "@/shared/i18n/locales/ru/vehicle.json"
import workspace from "@/shared/i18n/locales/ru/workspace.json"

describe("UrgencySummary", () => {
  it("names the level, its meaning and the basis in words", () => {
    render(
      <UrgencySummary
        level="high"
        reasons={["routine_fault", "rising_score", "unknown_reason"]}
        title="T1"
        reasonsLabel={workspace.verdict.riskBasis}
      />,
    )
    expect(screen.getByText("T1")).toBeTruthy()
    expect(document.querySelector('[data-icon="alert"]')).not.toBeNull()
    expect(screen.getByText(vehicle.urgencyMeaning.high)).toBeTruthy()
    expect(screen.getByText(workspace.verdict.riskBasis)).toBeTruthy()
    const items = screen.getAllByRole("listitem").map((item) => item.textContent)
    expect(items).toEqual([vehicle.urgencyReason.routine_fault, vehicle.urgencyReason.rising_score])
  })

  it("omits the basis when no reason is known", () => {
    render(<UrgencySummary level="low" reasons={[]} title="T2" reasonsLabel="L2" />)
    expect(screen.getByText(vehicle.urgencyMeaning.low)).toBeTruthy()
    expect(screen.queryByText("L2")).toBeNull()
  })
})
