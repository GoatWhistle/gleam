import { describe, expect, it } from "vitest"
import type { CheckSummary, Vehicle } from "@/entities/vehicle"
import {
  garageOrder,
  matchesQuery,
  matchesSelection,
  NO_SELECTION,
  searchKey,
  selectionSize,
  toggled,
} from "@/features/garage/garage-filter"

function check(status: CheckSummary["status"], score: number | null, day = 19): CheckSummary {
  return {
    session_id: "S-0001",
    checked_at: `2026-11-${String(day).padStart(2, "0")}T10:30:00Z`,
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
    ticket: null,
  }
}

const fleet = [
  vehicle("G-110", check("normal", 0.1, 21)),
  vehicle("G-102", check("anomaly", 0.6, 18)),
  vehicle("G-109", check("check_failed", null, 25)),
  vehicle("G-101", check("anomaly", 0.9, 18)),
  vehicle("G-103", null),
  vehicle("G-104", check("normal", 0.2, 20)),
]

describe("garage filter", () => {
  it("puts the freshest check first and vehicles without checks last", () => {
    expect(garageOrder(fleet).map((item) => item.garage_no)).toEqual([
      "G-109",
      "G-110",
      "G-104",
      "G-101",
      "G-102",
      "G-103",
    ])
  })

  it("shows everything when nothing is ticked", () => {
    expect(fleet.every((item) => matchesSelection(item, NO_SELECTION))).toBe(true)
  })

  it("keeps vehicles that match any ticked status and any ticked type", () => {
    const selection = { statuses: toggled([], "normal" as const), bodies: [] }
    expect(fleet.filter((item) => matchesSelection(item, selection))).toHaveLength(2)
    expect(selectionSize({ statuses: ["normal", "attention"], bodies: ["bus"] })).toBe(3)
    expect(toggled(["bus", "truck"], "bus")).toEqual(["truck"])
  })
})

const cyr = (...codes: number[]) => String.fromCodePoint(...codes)
const GE = cyr(0x0413)

describe("garage search", () => {
  const uaz = { ...vehicle(`${GE}-143`, null), vehicle_id: "A001MC178", make: "UAZ" }

  it("matches a plate said in Cyrillic against the Latin plate", () => {
    expect(searchKey(`${cyr(0x0410)} 001 ${cyr(0x041c, 0x0421)} 178`)).toBe("A001MC178")
    expect(matchesQuery(uaz, `${cyr(0x0430)}001${cyr(0x043c, 0x0441)}`)).toBe(true)
  })

  it("ignores spaces and dashes in the garage number", () => {
    expect(matchesQuery(uaz, `${GE} 143`)).toBe(true)
    expect(matchesQuery(uaz, `${GE}143`)).toBe(true)
    expect(matchesQuery(uaz, `${GE}-144`)).toBe(false)
  })

  it("finds a vehicle by make and keeps everything for an empty query", () => {
    expect(matchesQuery(uaz, "uaz")).toBe(true)
    expect(matchesQuery(uaz, "  ")).toBe(true)
  })
})
