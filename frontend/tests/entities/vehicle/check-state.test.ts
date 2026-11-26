import { describe, expect, it } from "vitest"
import { type CheckSummary, checkState } from "@/entities/vehicle"

const MISMATCH: CheckSummary = {
  session_id: "S-0087",
  checked_at: "2026-11-01T10:00:00Z",
  status: "anomaly",
  anomaly_type: "F12",
  anomaly_title: null,
  anomaly_score: 0.9,
  confidence: 0.94,
  signal_quality: "good",
  fault_mismatch: true,
}

describe("check state", () => {
  it("shows a fault the engine cannot have as a mismatch, not an anomaly", () => {
    expect(checkState(MISMATCH)).toBe("fault_mismatch")
    expect(checkState({ ...MISMATCH, fault_mismatch: false })).toBe("anomaly")
  })
})
