import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import common from "@/shared/i18n/locales/en/common.json"
import { Toast } from "@/shared/ui"

describe("Toast", () => {
  it("announces the message and closes on request", () => {
    const onClose = vi.fn()
    render(
      <LocaleProvider instance={createI18n("en")}>
        <Toast open icon="success" title="TKT-0001" onClose={onClose}>
          <p>sent</p>
        </Toast>
      </LocaleProvider>,
    )
    expect(screen.getByRole("status").textContent).toContain("TKT-0001")
    fireEvent.click(screen.getByRole("button", { name: common.action.close }))
    expect(onClose).toHaveBeenCalled()
  })

  it("renders nothing while closed", () => {
    render(
      <LocaleProvider instance={createI18n("en")}>
        <Toast open={false} icon="success" title="TKT-0001" onClose={() => undefined} />
      </LocaleProvider>,
    )
    expect(screen.queryByRole("status")).toBeNull()
  })
})
