import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { BarChart } from "@/shared/ui"

describe("BarChart", () => {
  it("labels every bar with its value, date and tone in reading order", () => {
    render(
      <BarChart
        title="T1"
        bars={[
          { key: "a", label: "D1", value: 0.3, valueText: "V1", tone: "good", toneText: "G" },
          { key: "b", label: "D2", value: null, valueText: "V2", tone: "missing", toneText: "M" },
          { key: "c", label: "D3", value: 0.9, valueText: "V3", tone: "bad", toneText: "B" },
        ]}
      />,
    )
    const items = screen.getAllByRole("listitem")
    expect(items.map((item) => item.textContent)).toEqual(["V1D1G", "V2D2M", "V3D3B"])
    expect(items.map((item) => item.dataset.tone)).toEqual(["good", "missing", "bad"])
    expect(items[2]?.style.getPropertyValue("--bar-value")).toBe("0.9")
    expect(screen.getByText("T1").closest("figure")).toBeTruthy()
  })
})
