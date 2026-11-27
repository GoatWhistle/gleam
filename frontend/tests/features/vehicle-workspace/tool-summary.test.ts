import { describe, expect, it } from "vitest"
import { toolSummary } from "@/features/vehicle-workspace/tool-trace/tool-summary"

describe("toolSummary", () => {
  it("reads check results with and without a fault code", () => {
    expect(toolSummary("get_diagnosis", "S-0009: anomaly F01")).toEqual({
      key: "workspace:toolSummary.diagnosisCode",
      values: { session: "S-0009", status: "anomaly", code: "F01" },
    })
    expect(toolSummary("get_diagnosis", "S-0003: check_failed")?.values).toEqual({
      session: "S-0003",
      status: "check_failed",
    })
    expect(toolSummary("get_diagnosis", "S-0999: not found")?.key).toBe(
      "workspace:toolSummary.diagnosisMissing",
    )
  })

  it("reads manual searches and instruction lookups", () => {
    expect(toolSummary("search_manual", "torque nuts: 8")).toEqual({
      key: "workspace:toolSummary.search",
      values: { query: "torque nuts", count: 8 },
    })
    expect(toolSummary("search_manual", "8 instruction passages")?.values).toEqual({ count: 8 })
  })

  it("reads ticket draft outcomes", () => {
    expect(toolSummary("create_ticket_draft", "draft")?.key).toBe("workspace:toolSummary.draft")
    expect(toolSummary("create_ticket_draft", "rejected: no request")?.key).toBe(
      "workspace:toolSummary.notAsked",
    )
    expect(toolSummary("create_ticket_draft", "refused: no_instruction")?.key).toBe(
      "workspace:toolSummary.refused",
    )
    expect(toolSummary("create_ticket_draft", "DRF-1")?.values).toEqual({ id: "DRF-1" })
  })

  it("leaves unknown tools to raw text", () => {
    expect(toolSummary("other", "x")).toBeNull()
  })
})
