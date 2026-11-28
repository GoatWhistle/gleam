import { type MessageKey, matchDataTerm } from "@/shared/i18n"
import type { IconName } from "@/shared/ui"

export type VehicleBody = "truck" | "bus" | "offroad"
export type FuelKind = "diesel" | "petrol"

const BODY_TERMS: Readonly<Record<VehicleBody, MessageKey>> = {
  truck: "vehicle:term.body.truck",
  bus: "vehicle:term.body.bus",
  offroad: "vehicle:term.body.offroad",
}

const FUEL_TERMS: Readonly<Record<FuelKind, MessageKey>> = {
  diesel: "vehicle:term.fuel.diesel",
  petrol: "vehicle:term.fuel.petrol",
}

export const BODY_LABEL: Readonly<Record<VehicleBody, MessageKey>> = {
  truck: "vehicle:body.truck",
  bus: "vehicle:body.bus",
  offroad: "vehicle:body.offroad",
}

export const BODY_ICON: Readonly<Record<VehicleBody, IconName>> = {
  truck: "truck",
  bus: "bus",
  offroad: "offroad",
}

export const FUEL_LABEL: Readonly<Record<FuelKind, MessageKey>> = {
  diesel: "vehicle:fuel.diesel",
  petrol: "vehicle:fuel.petrol",
}

export function vehicleBody(vehicleType: string): VehicleBody | null {
  return matchDataTerm(BODY_TERMS, vehicleType)
}

export function fuelKind(fuel: string): FuelKind | null {
  return matchDataTerm(FUEL_TERMS, fuel)
}

export function vehicleName(vehicle: { readonly make: string; readonly model: string | null }) {
  return vehicle.model ?? vehicle.make
}

export function vehicleHref(vehicleId: string): string {
  return `/vehicles/${encodeURIComponent(vehicleId)}`
}
