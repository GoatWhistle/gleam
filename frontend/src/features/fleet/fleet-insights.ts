import {
  checkState,
  FLEET_STATUSES,
  type FleetStatus,
  scoresTrend,
  type Vehicle,
} from "@/entities/vehicle"

export type StatusCounts = Readonly<Record<FleetStatus, number>>

export interface EngineLoad {
  readonly engine: string
  readonly total: number
  readonly counts: StatusCounts
}

export interface FaultLoad {
  readonly code: string
  readonly title: string | null
  readonly count: number
}

export const FAULT_LIMIT = 5

function emptyCounts(): Record<FleetStatus, number> {
  return { quarantine: 0, attention: 0, normal: 0 }
}

function share(load: EngineLoad): number {
  return load.total === 0 ? 0 : load.counts.quarantine / load.total
}

export function engineLoads(vehicles: readonly Vehicle[]): EngineLoad[] {
  const byEngine = new Map<string, Record<FleetStatus, number>>()
  for (const vehicle of vehicles) {
    const counts = byEngine.get(vehicle.engine_model) ?? emptyCounts()
    counts[vehicle.fleet_status] += 1
    byEngine.set(vehicle.engine_model, counts)
  }
  const loads = [...byEngine].map(([engine, counts]) => ({
    engine,
    counts,
    total: FLEET_STATUSES.reduce((sum, status) => sum + counts[status], 0),
  }))
  return loads.sort(
    (left, right) =>
      share(right) - share(left) ||
      right.total - left.total ||
      left.engine.localeCompare(right.engine, "ru", { numeric: true }),
  )
}

export function faultLoads(vehicles: readonly Vehicle[], limit = FAULT_LIMIT): FaultLoad[] {
  const byCode = new Map<string, FaultLoad>()
  for (const vehicle of vehicles) {
    const check = vehicle.latest_check
    if (checkState(check) !== "anomaly" || !check?.anomaly_type) continue
    const known = byCode.get(check.anomaly_type)
    byCode.set(check.anomaly_type, {
      code: check.anomaly_type,
      title: known?.title ?? check.anomaly_title,
      count: (known?.count ?? 0) + 1,
    })
  }
  return [...byCode.values()]
    .sort(
      (left, right) =>
        right.count - left.count || left.code.localeCompare(right.code, "en", { numeric: true }),
    )
    .slice(0, limit)
}

export function awaitingTicket(vehicles: readonly Vehicle[]): number {
  return vehicles.filter((vehicle) => vehicle.fleet_status === "quarantine" && !vehicle.ticket)
    .length
}

export interface RisingVehicle {
  readonly vehicle: Vehicle
  readonly from: number
  readonly to: number
}

export function risingVehicles(vehicles: readonly Vehicle[]): RisingVehicle[] {
  return vehicles
    .filter(
      (vehicle) =>
        vehicle.fleet_status !== "quarantine" &&
        checkState(vehicle.latest_check) === "anomaly" &&
        scoresTrend(vehicle.recent_scores) === "rising",
    )
    .map((vehicle) => ({
      vehicle,
      from: vehicle.recent_scores[0] ?? 0,
      to: vehicle.recent_scores.at(-1) ?? 0,
    }))
    .sort((left, right) => right.to - right.from - (left.to - left.from))
}
