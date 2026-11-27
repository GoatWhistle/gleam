import { describe, expect, it } from "vitest"
import {
  leadSentence,
  plainText,
  splitLead,
} from "@/features/vehicle-workspace/answer-text/answer-lead"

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

describe("splitLead", () => {
  it("keeps a manual name with a full stop inside the first sentence", () => {
    const manual = "Engines. Repair manual"
    expect(splitLead(`Torque 70 N (${manual}, page 137). Apply sealant.`, [manual])).toEqual([
      `Torque 70 N (${manual}, page 137).`,
      "Apply sealant.",
    ])
  })

  it("returns the whole text as the lead without a sentence end", () => {
    expect(splitLead("Torque 70 N")).toEqual(["Torque 70 N", ""])
  })
})
