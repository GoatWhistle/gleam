import { describe, expect, it } from "vitest"
import { excerpt, pageText } from "@/entities/manual/manual-text"

describe("pageText", () => {
  it("drops the leading page number and joins words broken by the layout", () => {
    expect(pageText("143\n\nthe knock must stop- ped after a cy-\ncle")).toBe(
      "the knock must stopped after a cycle",
    )
  })

  it("reflows layout lines into paragraphs and keeps list and table rows", () => {
    expect(pageText("Oil\npump\n\nModel-\n536\n- first item\n- second item\nA | B\nC | D")).toBe(
      "Oil pump\n\nModel-536\n- first item\n- second item\nA | B\nC | D",
    )
  })

  it("keeps dashes between words and numbers", () => {
    expect(pageText("step 2 - 3, see - table")).toBe("step 2 - 3, see - table")
  })
})

describe("excerpt", () => {
  it("flattens whitespace and cuts at a word boundary", () => {
    const text = `12\n\n${"word ".repeat(80)}`
    const short = excerpt(text, 40)
    expect(short.endsWith("…")).toBe(true)
    expect(short.length).toBeLessThanOrEqual(41)
    expect(short.startsWith("word")).toBe(true)
  })
})
