import { render as renderTree, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import type { Answer, Citation } from "@/entities/vehicle"
import { AnswerSections } from "@/features/vehicle-workspace/answer-sections/answer-sections"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import manual from "@/shared/i18n/locales/ru/manual.json"
import workspace from "@/shared/i18n/locales/ru/workspace.json"

const MANUAL = "M1"
const PAGE = `${MANUAL}, ${manual.pageWord} 31`
const REFERENCE = manual.pageRef.replace("{{page}}", "31")

const citation: Citation = { manual: MANUAL, slug: "m1", pdf_page: 31, quote: "Q1", ocr: false }

function answer(fields: Partial<Answer>): Answer {
  return {
    insufficient: false,
    no_instruction: false,
    observations: "",
    hypotheses: "",
    checks: "",
    repair: "R1",
    conflicts: "",
    limitations: "L1",
    unsupported_numbers: [],
    unsupported_ban: false,
    verified_numbers: 0,
    ...fields,
  }
}

function render(node: ReactNode) {
  return renderTree(<LocaleProvider instance={createI18n("ru")}>{node}</LocaleProvider>)
}

function labels(): string[] {
  return [...document.querySelectorAll("section")].map((item) => item.dataset.kind ?? "")
}

describe("AnswerSections", () => {
  it("places the manual contradiction between repair and limitations and opens its pages", async () => {
    const open = vi.fn()
    render(
      <AnswerSections
        answer={answer({ conflicts: `A (${PAGE}) B` })}
        citations={[citation]}
        onOpen={open}
      />,
    )
    expect(labels()).toEqual(["repair", "conflicts", "sources", "limitations"])
    expect(screen.getByText(workspace.answer.conflicts)).toBeTruthy()
    expect(screen.getByText(workspace.answer.conflictsNote)).toBeTruthy()
    const block = document.querySelector<HTMLElement>('section[data-kind="conflicts"]')
    const link = within(block ?? document.body).getByRole("button", { name: REFERENCE })
    await userEvent.click(link)
    expect(open).toHaveBeenCalledWith({ manual: MANUAL, slug: "m1", page: 31, quote: "Q1" })
  })

  it("hides the contradiction block when the section is empty", () => {
    render(<AnswerSections answer={answer({})} citations={[]} onOpen={() => undefined} />)
    expect(labels()).toEqual(["repair", "limitations"])
    expect(screen.queryByText(workspace.answer.conflicts)).toBeNull()
  })
})
