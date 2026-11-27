import { describe, expect, it } from "vitest"
import type { CheckSummary, FleetStatus, Vehicle } from "@/entities/vehicle"
import {
  fleetCounts,
  fleetOrder,
  isFleetFilter,
  matchesFleetFilter,
} from "@/features/fleet/fleet-order"
import { fleetReasons } from "@/features/fleet/fleet-reasons"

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

function vehicle(
  garageNo: string,
  fleetStatus: FleetStatus,
  latest: CheckSummary | null,
  reasons: string[] = [],
): Vehicle {
  return {
    vehicle_id: `X${garageNo}`,
    garage_no: garageNo,
    make: "MAZ",
    model: null,
    vehicle_type: "truck",
    engine_model: "E-1",
    fuel: "diesel",
    latest_check: latest,
    fleet_status: fleetStatus,
    fleet_reasons: reasons,
    recent_scores: [],
    ticket: null,
  }
}

const fleet = [
  vehicle("G-110", "normal", check("normal", 0.12)),
  vehicle("G-105", "attention", null),
  vehicle("G-102", "quarantine", check("anomaly", 0.77)),
  vehicle("G-109", "attention", check("check_failed", null)),
  vehicle("G-104", "attention", check("anomaly", 0.65)),
  vehicle("G-101", "quarantine", check("anomaly", 0.92)),
  vehicle("G-103", "quarantine", check("anomaly", 0.92)),
  vehicle("G-106", "normal", check("normal", 0.31)),
  vehicle("G-107", "attention", check("anomaly", 0.86)),
]

describe("fleet order", () => {
  it("puts quarantine first, then attention, then normal, each by score", () => {
    expect(fleetOrder(fleet).map((item) => item.garage_no)).toEqual([
      "G-101",
      "G-103",
      "G-102",
      "G-107",
      "G-104",
      "G-109",
      "G-105",
      "G-106",
      "G-110",
    ])
  })

  it("places failed recordings after anomalies inside attention", () => {
    const attention = fleetOrder(fleet).filter((item) => item.fleet_status === "attention")
    expect(attention.map((item) => item.latest_check?.status ?? "pending")).toEqual([
      "anomaly",
      "anomaly",
      "check_failed",
      "pending",
    ])
  })

  it("keeps the input untouched", () => {
    const before = fleet.map((item) => item.garage_no)
    fleetOrder(fleet)
    expect(fleet.map((item) => item.garage_no)).toEqual(before)
  })
})

describe("fleet filter", () => {
  it("counts each status and the whole fleet", () => {
    expect(fleetCounts(fleet)).toEqual({ quarantine: 3, attention: 4, normal: 2, all: 9 })
  })

  it("counts zero for an empty fleet", () => {
    expect(fleetCounts([])).toEqual({ quarantine: 0, attention: 0, normal: 0, all: 0 })
  })

  it("matches only the chosen status, and every vehicle for the whole fleet", () => {
    const pending = vehicle("G-200", "attention", null)
    expect(matchesFleetFilter(pending, "attention")).toBe(true)
    expect(matchesFleetFilter(pending, "quarantine")).toBe(false)
    expect(matchesFleetFilter(pending, "all")).toBe(true)
  })

  it("accepts only known filters from the address", () => {
    expect(isFleetFilter("quarantine")).toBe(true)
    expect(isFleetFilter("all")).toBe(true)
    expect(isFleetFilter("failed")).toBe(false)
    expect(isFleetFilter(null)).toBe(false)
  })
})

describe("fleet reasons", () => {
  it("puts the decisive reasons first and drops unknown codes", () => {
    const noisy = vehicle("G-300", "attention", check("anomaly", 0.7), [
      "routine_fault",
      "rising_score",
      "noisy_recording",
      "unknown_reason",
    ])
    expect(fleetReasons(noisy)).toEqual([
      "vehicle:urgencyReason.rising_score",
      "vehicle:urgencyReason.noisy_recording",
      "vehicle:urgencyReason.routine_fault",
    ])
  })

  it("names a failed recording and a vehicle without checks", () => {
    expect(fleetReasons(vehicle("G-301", "attention", check("check_failed", null)))).toEqual([
      "fleet:reason.recording_failed",
    ])
    expect(fleetReasons(vehicle("G-302", "attention", null))).toEqual(["fleet:reason.no_check"])
  })

  it("gives a normal vehicle no reasons", () => {
    expect(fleetReasons(vehicle("G-303", "normal", check("normal", 0.1)))).toEqual([])
  })
})
