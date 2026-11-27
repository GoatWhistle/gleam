import { render as renderTree, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import type { Citation } from "@/entities/vehicle"
import { AnswerText } from "@/features/vehicle-workspace/answer-text/answer-text"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import manual from "@/shared/i18n/locales/ru/manual.json"

const MANUAL = "236 RM"
const REFERENCE = manual.pageRef.replace("{{page}}", "12")

const citation: Citation = {
  manual: MANUAL,
  slug: "yamz-rk",
  pdf_page: 12,
  quote: "Q",
  ocr: false,
  figure: true,
}

function render(node: ReactNode) {
  return renderTree(<LocaleProvider instance={createI18n("ru")}>{node}</LocaleProvider>)
}

describe("AnswerText", () => {
  it("renders markdown lists and emphasis with page links inside", async () => {
    const open = vi.fn()
    render(
      <AnswerText
        text={`Check the belt **tension**:\n\n- deflection 10–15 mm (${MANUAL}, ${manual.pageWord} 12)\n- belt wear`}
        citations={[citation]}
        numbers={[]}
        onOpen={open}
      />,
    )

    expect(screen.getByText("tension").closest("strong")).not.toBeNull()
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    await userEvent.click(screen.getByRole("button", { name: REFERENCE }))
    expect(open).toHaveBeenCalledWith({
      manual: MANUAL,
      slug: "yamz-rk",
      page: 12,
      quote: "Q",
      figure: true,
    })
  })

  it("drops links and raw html from model output", () => {
    render(
      <AnswerText
        text={"See [site](https://example.com) <b>bold</b>"}
        citations={[]}
        numbers={[]}
        onOpen={vi.fn()}
      />,
    )

    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText(/site/)).toBeTruthy()
    expect(document.querySelector("b")).toBeNull()
  })
})
