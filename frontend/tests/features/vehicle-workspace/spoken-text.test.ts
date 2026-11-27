import { describe, expect, it } from "vitest"
import { spokenText } from "@/features/vehicle-workspace/message-shell/spoken-text"

describe("spokenText", () => {
  it("joins the parts into sentences and skips empty ones", () => {
    expect(spokenText(["Stop the vehicle", null, " ", "Generator.", "Why?"])).toBe(
      "Stop the vehicle. Generator. Why?",
    )
  })
})
