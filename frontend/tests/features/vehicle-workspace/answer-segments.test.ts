import { describe, expect, it } from "vitest"
import {
  answerSegments,
  dropRepeatedPages,
  listItems,
  unwrapReferences,
} from "@/features/vehicle-workspace/answer-text/answer-segments"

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
      { kind: "text", text: ", item " },
      { kind: "value", text: "1" },
      { kind: "text", text: ")." },
    ])
  })

  it("sets measured values apart without splitting codes or words", () => {
    const segments = answerSegments(
      "Gap 0,25-0,30 mm on F08, engine 5234.10 at 120 rpm, item 6.4.2.",
      [],
      "p.",
      [],
    )
    expect(segments.filter((segment) => segment.kind === "value").map((item) => item.text)).toEqual(
      ["0,25", "0,30", "5234.10", "120", "6.4.2"],
    )
  })

  it("leaves list numbering as text", () => {
    const segments = answerSegments("1. Check the gap. 2. Tighten to 120 Nm.", [], "p.", [])
    expect(segments.filter((segment) => segment.kind === "value").map((item) => item.text)).toEqual(
      ["120"],
    )
  })

  it("keeps an unverified number as one mark inside a range", () => {
    const segments = answerSegments("Torque 120-150 Nm", [], "p.", ["150"])
    expect(segments).toEqual([
      { kind: "text", text: "Torque " },
      { kind: "value", text: "120" },
      { kind: "text", text: "-" },
      { kind: "number", text: "150" },
      { kind: "text", text: " Nm" },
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

describe("unwrapReferences", () => {
  it("drops the brackets around page references and keeps the clause", () => {
    const segments = unwrapReferences(answerSegments("A (M1, p. 7, item z). B", ["M1"], "p.", []))
    expect(segments.map((segment) => segment.text).join("|")).toBe("A |M1, p. 7|, item z. B")
  })

  it("drops a repeated reference to the same page", () => {
    const segments = unwrapReferences(answerSegments("A (M1, p. 7; M1, p. 7).", ["M1"], "p.", []))
    expect(segments.map((segment) => segment.text).join("|")).toBe("A |M1, p. 7|.")
  })

  it("joins neighbouring references with a space", () => {
    const segments = unwrapReferences(answerSegments("A (M1, p. 7; M1, p. 9).", ["M1"], "p.", []))
    expect(segments.map((segment) => segment.text).join("|")).toBe("A |M1, p. 7| |M1, p. 9|.")
  })
})

describe("listItems", () => {
  it("splits a numbered run into items", () => {
    expect(listItems("1. Check the valve. 2. Replace the membrane.")).toEqual([
      "Check the valve.",
      "Replace the membrane.",
    ])
  })

  it("splits items numbered with a bracket", () => {
    expect(listItems("1) Measure the pressure. 2) Check the sensor.")).toEqual([
      "Measure the pressure.",
      "Check the sensor.",
    ])
  })

  it("keeps plain text whole", () => {
    expect(listItems("Tighten to 2. Then check.")).toEqual(["Tighten to 2. Then check."])
  })
})

describe("dropRepeatedPages", () => {
  const page = (number: number) => ({
    kind: "page" as const,
    text: `M1, p. ${number.toString()}`,
    manual: "M1",
    page: number,
  })

  it("keeps the first mention of a page and drops later ones", () => {
    const segments = dropRepeatedPages([
      { kind: "text", text: "Check the gap " },
      page(7),
      { kind: "text", text: " and the torque " },
      page(7),
      { kind: "text", text: "." },
    ])
    expect(segments).toEqual([
      { kind: "text", text: "Check the gap " },
      page(7),
      { kind: "text", text: " and the torque." },
    ])
  })

  it("marks a page that directly follows another page of the same manual", () => {
    const segments = dropRepeatedPages([
      { kind: "text", text: "See " },
      page(102),
      { kind: "text", text: " " },
      page(104),
      { kind: "text", text: "." },
    ])
    expect(segments).toEqual([
      { kind: "text", text: "See " },
      page(102),
      { ...page(104), follows: true },
      { kind: "text", text: "." },
    ])
  })
})
