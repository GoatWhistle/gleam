import { describe, expect, it } from "vitest"
import { answerSegments } from "@/features/vehicle-workspace/answer-text/answer-segments"

const MANUAL = "236-3902150-B RE"

describe("answer segments", () => {
  it("turns manual page references into page segments", () => {
    const segments = answerSegments(
      `Check the rings (${MANUAL}, p. 53, item 1).`,
      [MANUAL],
      "p.",
      [],
    )
    expect(segments).toEqual([
      { kind: "text", text: "Check the rings (" },
      { kind: "page", text: `${MANUAL}, p. 53`, manual: MANUAL, page: 53 },
      { kind: "text", text: ", item 1)." },
    ])
  })

  it("marks unsupported numbers only as whole numbers", () => {
    const segments = answerSegments("Torque 12 and 120 and 0,5 bar", [], "p.", ["12", "0,5"])
    expect(segments.filter((segment) => segment.kind === "number")).toEqual([
      { kind: "number", text: "12" },
      { kind: "number", text: "0,5" },
    ])
  })

  it("keeps page numbers out of the unverified marks", () => {
    const segments = answerSegments(`See ${MANUAL}, p. 12`, [MANUAL], "p.", ["12"])
    expect(segments.map((segment) => segment.kind)).toEqual(["text", "page"])
  })

  it("leaves text untouched without references or numbers", () => {
    expect(answerSegments("Plain text", [], "p.", [])).toEqual([
      { kind: "text", text: "Plain text" },
    ])
  })
})
