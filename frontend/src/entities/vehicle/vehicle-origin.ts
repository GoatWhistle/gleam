import { useState } from "react"
import type { MessageKey } from "@/shared/i18n"

export type VehicleOrigin = "garage" | "fleet"

const STORAGE_KEY = "gleam-vehicle-origin"

export const ORIGIN_PATH: Readonly<Record<VehicleOrigin, string>> = {
  garage: "/",
  fleet: "/fleet",
}

export const ORIGIN_LABEL: Readonly<Record<VehicleOrigin, MessageKey>> = {
  garage: "vehicle:garage",
  fleet: "common:shell.fleet",
}

export const FLEET_VEHICLE_PARAM = "vehicle"

export function fleetSelectionSearch(vehicleId: string): string {
  return `?${new URLSearchParams({ [FLEET_VEHICLE_PARAM]: vehicleId })}`
}

export function originHref(origin: VehicleOrigin, vehicleId: string): string {
  if (origin === "fleet") return `${ORIGIN_PATH.fleet}${fleetSelectionSearch(vehicleId)}`
  return ORIGIN_PATH[origin]
}

export function readVehicleOrigin(): VehicleOrigin {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "fleet" ? "fleet" : "garage"
  } catch {
    return "garage"
  }
}

export function rememberVehicleOrigin(origin: VehicleOrigin): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, origin)
  } catch {
    return
  }
}

export function useVehicleOrigin(): VehicleOrigin {
  const [origin] = useState(readVehicleOrigin)
  return origin
}
