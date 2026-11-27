import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { FiguresLegend } from "@/entities/vehicle"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import vehicle from "@/shared/i18n/locales/en/vehicle.json"

describe("FiguresLegend", () => {
  it("explains the score and the confidence with their thresholds", () => {
    render(
      <LocaleProvider instance={createI18n("en")}>
        <FiguresLegend />
      </LocaleProvider>,
    )
    expect(screen.getByText(vehicle.check.score).tagName).toBe("DT")
    expect(screen.getByText(vehicle.check.confidence).tagName).toBe("DT")
    expect(screen.getByText(vehicle.check.scoreHint.replace("{{threshold}}", "0.50"))).toBeTruthy()
    expect(
      screen.getByText(vehicle.check.confidenceHint.replace("{{threshold}}", "0.50")),
    ).toBeTruthy()
  })
})
