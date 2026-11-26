import { describe, expect, it } from "vitest"
import { highlightQuote } from "@/entities/manual/page-highlight"

describe("page highlight", () => {
  it("marks the quote on the reflowed page even when the layout wraps lines", () => {
    const page = "Intro.\nReplace the piston\nrings and   liners.\nEnd."
    const parts = highlightQuote(page, "replace the piston rings and liners")
    expect(parts.filter((part) => part.marked).map((part) => part.text)).toEqual([
      "Replace the piston rings and   liners",
    ])
    expect(parts.map((part) => part.text).join("")).toBe(
      "Intro. Replace the piston rings and   liners. End.",
    )
  })

  it("matches a quote whose hyphen is followed by a space", () => {
    const parts = highlightQuote("Model-\n536\n\nOil pump", "Model- 536 Oil pump")
    expect(parts.some((part) => part.marked)).toBe(true)
  })

  it("falls back to the beginning of a long quote", () => {
    const start = "a".repeat(70)
    const parts = highlightQuote(`x ${start} y`, `${start} missing tail`)
    expect(parts.some((part) => part.marked)).toBe(true)
  })

  it("returns the page unmarked when the quote is absent", () => {
    expect(highlightQuote("Page text", "other words")).toEqual([
      { text: "Page text", marked: false },
    ])
    expect(highlightQuote("Page text", undefined)).toEqual([{ text: "Page text", marked: false }])
  })
})
