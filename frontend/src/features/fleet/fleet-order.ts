import {
  type CheckState,
  checkState,
  FLEET_STATUSES,
  type FleetStatus,
  type Vehicle,
} from "@/entities/vehicle"

export const FLEET_FILTERS = [...FLEET_STATUSES, "all"] as const

export type FleetFilter = (typeof FLEET_FILTERS)[number]

const STATUS_RANK: Readonly<Record<FleetStatus, number>> = {
  quarantine: 0,
  attention: 1,
  normal: 2,
}

const CHECK_RANK: Readonly<Record<CheckState, number>> = {
  anomaly: 0,
  normal: 0,
  fault_mismatch: 1,
  check_failed: 1,
  pending: 2,
}

export function isFleetFilter(value: unknown): value is FleetFilter {
  return typeof value === "string" && (FLEET_FILTERS as readonly string[]).includes(value)
}

export function matchesFleetFilter(vehicle: Vehicle, filter: FleetFilter): boolean {
  return filter === "all" || vehicle.fleet_status === filter
}

export function fleetCounts(vehicles: readonly Vehicle[]): Record<FleetFilter, number> {
  const counts: Record<FleetFilter, number> = {
    quarantine: 0,
    attention: 0,
    normal: 0,
    all: vehicles.length,
  }
  for (const vehicle of vehicles) counts[vehicle.fleet_status] += 1
  return counts
}

function compareScores(left: Vehicle, right: Vehicle): number {
  const first = left.latest_check?.anomaly_score ?? null
  const second = right.latest_check?.anomaly_score ?? null
  if (first === second) return 0
  if (first === null) return 1
  if (second === null) return -1
  return second - first
}

function checkRank(vehicle: Vehicle): number {
  return CHECK_RANK[checkState(vehicle.latest_check)]
}

export function fleetOrder(vehicles: readonly Vehicle[]): Vehicle[] {
  return [...vehicles].sort(
    (left, right) =>
      STATUS_RANK[left.fleet_status] - STATUS_RANK[right.fleet_status] ||
      checkRank(left) - checkRank(right) ||
      compareScores(left, right) ||
      left.garage_no.localeCompare(right.garage_no, "ru", { numeric: true }),
  )
}
