import { describe, expect, it } from "vitest"
import type { CheckSummary, FleetStatus, Vehicle } from "@/entities/vehicle"
import {
  awaitingTicket,
  engineLoads,
  faultLoads,
  risingVehicles,
} from "@/features/fleet/fleet-insights"

function check(status: CheckSummary["status"], code: string | null = null): CheckSummary {
  return {
    session_id: "S-0001",
    checked_at: "2026-11-19T10:30:00Z",
    status,
    anomaly_type: code,
    anomaly_title: code === null ? null : `Title ${code}`,
    anomaly_score: status === "check_failed" ? null : 0.8,
    confidence: 0.8,
    signal_quality: "good",
    fault_mismatch: false,
  }
}

function vehicle(
  id: string,
  engine: string,
  status: FleetStatus,
  latest: CheckSummary | null,
  ticketed = false,
): Vehicle {
  return {
    vehicle_id: id,
    garage_no: id,
    make: "MAZ",
    model: null,
    vehicle_type: "truck",
    engine_model: engine,
    fuel: "diesel",
    latest_check: latest,
    fleet_status: status,
    fleet_reasons: [],
    recent_scores: [],
    ticket: ticketed
      ? {
          ticket_id: `T-${id}`,
          draft_id: "d",
          session_id: "S-0001",
          anomaly_type: "F01",
          urgency: "high",
          created_at: "2026-11-20T10:00:00Z",
        }
      : null,
  }
}

const fleet = [
  vehicle("A", "E-1", "quarantine", check("anomaly", "F05"), true),
  vehicle("B", "E-1", "normal", check("normal")),
  vehicle("C", "E-2", "quarantine", check("anomaly", "F03")),
  vehicle("D", "E-2", "quarantine", check("anomaly", "F05")),
  vehicle("E", "E-3", "attention", check("check_failed")),
  vehicle("F", "E-3", "attention", { ...check("anomaly", "F09"), fault_mismatch: true }),
  vehicle("G", "E-3", "normal", null),
]

describe("fleet insights", () => {
  it("ranks engines by the share of their vehicles in quarantine", () => {
    expect(
      engineLoads(fleet).map((load) => [load.engine, load.counts.quarantine, load.total]),
    ).toEqual([
      ["E-2", 2, 2],
      ["E-1", 1, 2],
      ["E-3", 0, 3],
    ])
  })

  it("counts faults only from anomalies the engine can have", () => {
    expect(faultLoads(fleet)).toEqual([
      { code: "F05", title: "Title F05", count: 2 },
      { code: "F03", title: "Title F03", count: 1 },
    ])
    expect(faultLoads(fleet, 1)).toHaveLength(1)
  })

  it("counts quarantined vehicles still waiting for a ticket", () => {
    expect(awaitingTicket(fleet)).toBe(2)
  })

  it("lists vehicles outside quarantine whose deviation keeps growing", () => {
    const worse = {
      ...vehicle("H", "E-1", "attention", check("anomaly", "F01")),
      recent_scores: [0.1, 0.4, 0.7],
    }
    const calm = {
      ...vehicle("I", "E-1", "attention", check("anomaly", "F01")),
      recent_scores: [0.5, 0.5],
    }
    const held = {
      ...vehicle("J", "E-1", "quarantine", check("anomaly", "F01")),
      recent_scores: [0.1, 0.9],
    }
    expect(risingVehicles([calm, held, worse])).toEqual([{ vehicle: worse, from: 0.1, to: 0.7 }])
  })
})
