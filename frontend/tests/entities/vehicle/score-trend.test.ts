import { describe, expect, it } from "vitest"
import type { CheckSummary } from "@/entities/vehicle"
import { scoresTrend, scoreTrend } from "@/entities/vehicle"

function check(score: number | null, status: CheckSummary["status"] = "normal"): CheckSummary {
  return {
    session_id: "S-0001",
    checked_at: "2026-10-01T10:00:00Z",
    status,
    anomaly_type: null,
    anomaly_title: null,
    anomaly_score: score,
    confidence: score === null ? null : 0.8,
    signal_quality: status === "check_failed" ? "bad" : "good",
    fault_mismatch: false,
  }
}

describe("score trend", () => {
  it("reads a rise of at least 0.1 over the last three checks", () => {
    expect(scoreTrend([check(0.2), check(0.5), check(0.76, "anomaly")])).toBe("rising")
  })

  it("reads a fall and a stable series", () => {
    expect(scoreTrend([check(0.8, "anomaly"), check(0.3)])).toBe("falling")
    expect(scoreTrend([check(0.2), check(0.25)])).toBe("stable")
  })

  it("skips failed recordings and needs two scores", () => {
    expect(scoreTrend([check(0.2), check(null, "check_failed")])).toBe("unknown")
    expect(scoreTrend([check(0.2), check(null, "check_failed"), check(0.9, "anomaly")])).toBe(
      "rising",
    )
  })

  it("looks only at the three latest scores", () => {
    expect(scoreTrend([check(0.9, "anomaly"), check(0.3), check(0.3), check(0.35)])).toBe("stable")
  })
})

describe("fleet score trend", () => {
  it("reads the trend straight from the latest scores", () => {
    expect(scoresTrend([0.4, 0.55, 0.7])).toBe("rising")
    expect(scoresTrend([0.7, 0.5])).toBe("falling")
    expect(scoresTrend([0.9, 0.3, 0.3, 0.35])).toBe("stable")
    expect(scoresTrend([0.5])).toBe("unknown")
  })
})
