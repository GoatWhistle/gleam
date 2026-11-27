import {
  FLEET_STATUSES,
  type FleetStatus,
  type Vehicle,
  type VehicleBody,
  vehicleBody,
} from "@/entities/vehicle"
import type { MessageKey } from "@/shared/i18n"

export const GARAGE_FILTERS = ["all", ...FLEET_STATUSES] as const

export type GarageFilter = (typeof GARAGE_FILTERS)[number]

export const ALL_LABEL: MessageKey = "home:filter.all"

export const BODY_FILTERS = ["all", "truck", "bus", "offroad"] as const satisfies readonly (
  | "all"
  | VehicleBody
)[]

export type BodyFilter = (typeof BODY_FILTERS)[number]

const LOOKALIKE: ReadonlyMap<number, string> = new Map([
  [0x0410, "A"],
  [0x0412, "B"],
  [0x0415, "E"],
  [0x0401, "E"],
  [0x041a, "K"],
  [0x041c, "M"],
  [0x041d, "H"],
  [0x041e, "O"],
  [0x0420, "P"],
  [0x0421, "C"],
  [0x0422, "T"],
  [0x0423, "Y"],
  [0x0425, "X"],
])

export function isGarageFilter(value: unknown): value is GarageFilter {
  return typeof value === "string" && (GARAGE_FILTERS as readonly string[]).includes(value)
}

export function matchesFilter(vehicle: Vehicle, filter: GarageFilter): boolean {
  return filter === "all" || vehicle.fleet_status === filter
}

export function filterCounts(vehicles: readonly Vehicle[]): Record<GarageFilter, number> {
  const count = (status: FleetStatus) =>
    vehicles.filter((vehicle) => vehicle.fleet_status === status).length
  return {
    all: vehicles.length,
    quarantine: count("quarantine"),
    attention: count("attention"),
    normal: count("normal"),
  }
}

export function matchesBody(vehicle: Vehicle, filter: BodyFilter): boolean {
  return filter === "all" || vehicleBody(vehicle.vehicle_type) === filter
}

export function bodyCounts(vehicles: readonly Vehicle[]): Record<BodyFilter, number> {
  const count = (body: VehicleBody) =>
    vehicles.filter((vehicle) => vehicleBody(vehicle.vehicle_type) === body).length
  return {
    all: vehicles.length,
    truck: count("truck"),
    bus: count("bus"),
    offroad: count("offroad"),
  }
}

export function searchKey(text: string): string {
  return Array.from(
    text.toUpperCase(),
    (letter) => LOOKALIKE.get(letter.codePointAt(0) ?? 0) ?? letter,
  )
    .join("")
    .replace(/[^0-9A-Z\p{Script=Cyrillic}]/gu, "")
}

export function matchesQuery(vehicle: Vehicle, query: string): boolean {
  const key = searchKey(query)
  if (key === "") return true
  const fields = [vehicle.garage_no, vehicle.vehicle_id, vehicle.make, vehicle.model ?? ""]
  return fields.some((field) => searchKey(field).includes(key))
}

function checkedAt(vehicle: Vehicle): number {
  const at = vehicle.latest_check?.checked_at
  return at === undefined ? Number.NEGATIVE_INFINITY : Date.parse(at)
}

export function garageOrder(vehicles: readonly Vehicle[]): Vehicle[] {
  return [...vehicles].sort((left, right) => {
    const difference = checkedAt(right) - checkedAt(left)
    if (difference !== 0 && !Number.isNaN(difference)) return difference
    return left.garage_no.localeCompare(right.garage_no, "ru", { numeric: true })
  })
}
