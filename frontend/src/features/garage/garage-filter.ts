import { type CheckState, checkState, type Vehicle } from "@/entities/vehicle"
import type { MessageKey } from "@/shared/i18n"

export const GARAGE_FILTERS = ["all", "anomaly", "failed", "normal"] as const

export type GarageFilter = (typeof GARAGE_FILTERS)[number]

export const FILTER_LABEL: Readonly<Record<GarageFilter, MessageKey>> = {
  all: "home:filter.all",
  anomaly: "home:filter.anomaly",
  failed: "home:filter.failed",
  normal: "home:filter.normal",
}

const FILTER_STATES: Readonly<Record<GarageFilter, readonly CheckState[]>> = {
  all: ["anomaly", "fault_mismatch", "check_failed", "pending", "normal"],
  anomaly: ["anomaly"],
  failed: ["check_failed"],
  normal: ["normal"],
}

const STATE_RANK: Readonly<Record<CheckState, number>> = {
  anomaly: 0,
  fault_mismatch: 1,
  check_failed: 1,
  pending: 2,
  normal: 3,
}

export function isGarageFilter(value: unknown): value is GarageFilter {
  return typeof value === "string" && (GARAGE_FILTERS as readonly string[]).includes(value)
}

export function matchesFilter(vehicle: Vehicle, filter: GarageFilter): boolean {
  return FILTER_STATES[filter].includes(checkState(vehicle.latest_check))
}

export function filterCounts(vehicles: readonly Vehicle[]): Record<GarageFilter, number> {
  return {
    all: vehicles.length,
    anomaly: vehicles.filter((vehicle) => matchesFilter(vehicle, "anomaly")).length,
    failed: vehicles.filter((vehicle) => matchesFilter(vehicle, "failed")).length,
    normal: vehicles.filter((vehicle) => matchesFilter(vehicle, "normal")).length,
  }
}

function score(vehicle: Vehicle): number {
  return vehicle.latest_check?.anomaly_score ?? 0
}

export function garageOrder(vehicles: readonly Vehicle[]): Vehicle[] {
  return [...vehicles].sort((left, right) => {
    const rank =
      STATE_RANK[checkState(left.latest_check)] - STATE_RANK[checkState(right.latest_check)]
    if (rank !== 0) return rank
    if (checkState(left.latest_check) === "anomaly") {
      const difference = score(right) - score(left)
      if (difference !== 0) return difference
    }
    return left.garage_no.localeCompare(right.garage_no, "ru", { numeric: true })
  })
}
