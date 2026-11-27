import { describe, expect, it } from "vitest"
import { leadSentence, plainText } from "@/features/vehicle-workspace/answer-text/spoken-text"

describe("leadSentence", () => {
  it("keeps decimals and stops at the first sentence", () => {
    expect(leadSentence("Torque is 2.5 kgf. Then check the gasket.")).toBe("Torque is 2.5 kgf.")
  })

  it("returns the whole text without a sentence end", () => {
    expect(leadSentence("  Hello there  ")).toBe("Hello there")
  })
})

describe("plainText", () => {
  it("drops page references before reading", () => {
    expect(
      plainText("Tighten to 50 N (Manual A, page 12). Then check.", ["Manual A"], "page"),
    ).toBe("Tighten to 50 N. Then check.")
  })
})
