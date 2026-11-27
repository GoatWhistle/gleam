import { describe, expect, it } from "vitest"
import type { CheckSummary, Vehicle } from "@/entities/vehicle"
import { filterCounts, garageOrder, matchesFilter } from "@/features/garage/garage-filter"

function check(status: CheckSummary["status"], score: number | null): CheckSummary {
  return {
    session_id: "S-0001",
    checked_at: "2026-11-19T10:30:00Z",
    status,
    anomaly_type: status === "anomaly" ? "F01" : null,
    anomaly_title: null,
    anomaly_score: score,
    confidence: score === null ? null : 0.8,
    signal_quality: status === "check_failed" ? "bad" : "good",
    fault_mismatch: false,
  }
}

function vehicle(garageNo: string, latest: CheckSummary | null): Vehicle {
  return {
    vehicle_id: `X${garageNo}`,
    garage_no: garageNo,
    make: "MAZ",
    model: null,
    vehicle_type: "truck",
    engine_model: "E-1",
    fuel: "diesel",
    latest_check: latest,
    fleet_status: latest?.status === "normal" ? "normal" : "attention",
    fleet_reasons: [],
    recent_scores: [],
  }
}

const fleet = [
  vehicle("G-110", check("normal", 0.1)),
  vehicle("G-102", check("anomaly", 0.6)),
  vehicle("G-109", check("check_failed", null)),
  vehicle("G-101", check("anomaly", 0.9)),
  vehicle("G-103", null),
  vehicle("G-104", check("normal", 0.2)),
]

describe("garage filter", () => {
  it("puts anomalies first by score, then failed, pending and normal by garage number", () => {
    expect(garageOrder(fleet).map((item) => item.garage_no)).toEqual([
      "G-101",
      "G-102",
      "G-109",
      "G-103",
      "G-104",
      "G-110",
    ])
  })

  it("counts every filter from the latest check", () => {
    expect(filterCounts(fleet)).toEqual({ all: 6, anomaly: 2, failed: 1, normal: 2 })
  })

  it("keeps vehicles without a result only in the full list", () => {
    const pending = vehicle("G-200", null)
    expect(matchesFilter(pending, "all")).toBe(true)
    expect(matchesFilter(pending, "anomaly")).toBe(false)
    expect(matchesFilter(pending, "normal")).toBe(false)
  })
})
