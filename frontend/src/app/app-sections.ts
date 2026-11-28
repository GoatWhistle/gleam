import { matchPath } from "react-router"
import { ORIGIN_PATH, readVehicleOrigin, type VehicleOrigin } from "@/entities/vehicle"

export const SECTIONS = [
  { to: "/", key: "garage", icon: "vehicle" },
  { to: "/fleet", key: "fleet", icon: "fleet" },
] as const

export const LIST_ORIGIN: readonly (readonly [string, VehicleOrigin])[] = [
  ["/", "garage"],
  ["/fleet", "fleet"],
]

const VEHICLE_ROUTES = ["/vehicles/:vehicleId", "/vehicles/:vehicleId/order"]

export function isVehicleRoute(pathname: string): boolean {
  return VEHICLE_ROUTES.some((pattern) => matchPath(pattern, pathname) !== null)
}

export function listOrigin(pathname: string): VehicleOrigin | undefined {
  return LIST_ORIGIN.find(([pattern]) => matchPath(pattern, pathname) !== null)?.[1]
}

export function activeSection(pathname: string): string | null {
  const list = LIST_ORIGIN.find(([pattern]) => matchPath(pattern, pathname) !== null)
  if (list !== undefined) return list[0]
  if (isVehicleRoute(pathname)) return ORIGIN_PATH[readVehicleOrigin()]
  return null
}
