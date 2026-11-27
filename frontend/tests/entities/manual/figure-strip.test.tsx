import { render as renderTree, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import { FigureStrip } from "@/entities/manual"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import manual from "@/shared/i18n/locales/ru/manual.json"

const FIGURE = { manual: "236 RM", slug: "yamz-rk", page: 62, figure: true }

function render(node: ReactNode) {
  return renderTree(<LocaleProvider instance={createI18n("ru")}>{node}</LocaleProvider>)
}

describe("FigureStrip", () => {
  it("shows nothing without figures", () => {
    const { container } = render(<FigureStrip figures={[]} onOpen={vi.fn()} />)
    expect(container.textContent).toBe("")
  })

  it("opens the page of a figure from its thumbnail", async () => {
    const open = vi.fn()
    render(<FigureStrip figures={[FIGURE]} onOpen={open} />)
    const name = manual.figureOpen.replace("{{page}}", "62").replace("{{manual}}", "236 RM")

    const thumbnail = screen.getByRole("button", { name })
    expect(thumbnail.querySelector("img")?.getAttribute("src")).toBe(
      "/api/v1/manuals/yamz-rk/pages/62/image",
    )
    await userEvent.click(thumbnail)
    expect(open).toHaveBeenCalledWith(FIGURE)
  })
})
