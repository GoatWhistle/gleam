import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Stat } from "@/shared/ui"

describe("Stat", () => {
  it("shows the label, the value and the caption in reading order", () => {
    const { container } = render(<Stat label="L1" value="17" caption="C1" tone="danger" />)
    expect(container.textContent).toBe("L117C1")
    expect(screen.getByText("17").className).toContain("danger")
  })

  it("renders only the value when nothing else is given", () => {
    const { container } = render(<Stat value="8" />)
    expect(container.textContent).toBe("8")
  })
})
