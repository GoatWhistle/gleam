import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Answer } from "@/entities/vehicle"
import { AnswerTrust } from "@/features/vehicle-workspace/answer-trust/answer-trust"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import workspace from "@/shared/i18n/locales/en/workspace.json"

function answer(fields: Partial<Answer>): Answer {
  return {
    insufficient: false,
    no_instruction: false,
    observations: "Torque 50",
    hypotheses: "",
    checks: "",
    repair: "",
    conflicts: "",
    limitations: "",
    unsupported_numbers: [],
    unsupported_ban: false,
    verified_numbers: 0,
    ...fields,
  }
}

function show(value: Answer) {
  return render(
    <LocaleProvider instance={createI18n("en")}>
      <AnswerTrust answer={value} />
    </LocaleProvider>,
  )
}

describe("AnswerTrust", () => {
  it("renders nothing without checked or removed numbers", () => {
    const { container } = show(answer({}))
    expect(container.textContent).toBe("")
  })

  it("counts numbers checked against the pages", () => {
    show(answer({ verified_numbers: 3 }))
    expect(
      screen.getByText(workspace.answer.verifiedCount.replace("{{count, number}}", "3")),
    ).toBeTruthy()
  })

  it("counts removed numbers and explains only marks still in the text", () => {
    show(answer({ unsupported_numbers: ["120", "7"], observations: "Gap 7 mm" }))
    expect(
      screen.getByText(workspace.answer.removedCount.replace("{{count, number}}", "2")),
    ).toBeTruthy()
    expect(screen.getByText("7")).toBeTruthy()
    expect(screen.queryByText("120")).toBeNull()
  })
})
