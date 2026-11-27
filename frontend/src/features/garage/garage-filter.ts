import { type FleetStatus, type Vehicle, type VehicleBody, vehicleBody } from "@/entities/vehicle"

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

export const BODIES = ["truck", "bus", "offroad"] as const satisfies readonly VehicleBody[]

export interface GarageSelection {
  readonly statuses: readonly FleetStatus[]
  readonly bodies: readonly VehicleBody[]
}

export const NO_SELECTION: GarageSelection = { statuses: [], bodies: [] }

export function matchesStatuses(vehicle: Vehicle, statuses: readonly FleetStatus[]): boolean {
  return statuses.length === 0 || statuses.includes(vehicle.fleet_status)
}

export function matchesBodies(vehicle: Vehicle, bodies: readonly VehicleBody[]): boolean {
  const body = vehicleBody(vehicle.vehicle_type)
  return bodies.length === 0 || (body !== null && bodies.includes(body))
}

export function matchesSelection(vehicle: Vehicle, selection: GarageSelection): boolean {
  return matchesStatuses(vehicle, selection.statuses) && matchesBodies(vehicle, selection.bodies)
}

export function selectionSize(selection: GarageSelection): number {
  return selection.statuses.length + selection.bodies.length
}

export function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item]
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
