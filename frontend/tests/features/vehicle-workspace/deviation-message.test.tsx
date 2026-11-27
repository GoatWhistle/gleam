import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { CheckSummary } from "@/entities/vehicle"
import { DeviationMessage } from "@/features/vehicle-workspace/deviation-message/deviation-message"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import workspace from "@/shared/i18n/locales/en/workspace.json"

function check(
  session: string,
  day: string,
  score: number | null,
  status: CheckSummary["status"],
): CheckSummary {
  return {
    session_id: session,
    checked_at: `2026-11-${day}T10:00:00Z`,
    status,
    anomaly_type: null,
    anomaly_title: null,
    anomaly_score: score,
    confidence: null,
    signal_quality: null,
    fault_mismatch: false,
  }
}

function show(checks: readonly CheckSummary[]) {
  return render(
    <LocaleProvider instance={createI18n("en")}>
      <ul>
        <DeviationMessage checks={checks} />
      </ul>
    </LocaleProvider>,
  )
}

describe("DeviationMessage", () => {
  it("says the engine got worse and shows each check as a percentage", () => {
    show([
      check("S-1", "01", 0.33, "normal"),
      check("S-2", "02", null, "check_failed"),
      check("S-3", "03", 0.9, "anomaly"),
    ])
    expect(screen.getByText(workspace.deviation.rising)).toBeTruthy()
    const bars = screen.getAllByRole("listitem").filter((item) => item.dataset.tone !== undefined)
    expect(bars.map((bar) => bar.dataset.tone)).toEqual(["good", "missing", "bad"])
    expect(bars[0]?.textContent).toContain("33%")
    expect(bars[2]?.textContent).toContain("90%")
  })

  it("does not compare a single scored check", () => {
    show([check("S-1", "01", 0.2, "normal")])
    expect(screen.getByText(workspace.deviation.unknown)).toBeTruthy()
  })
})
