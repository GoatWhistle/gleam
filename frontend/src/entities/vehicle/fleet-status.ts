import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { Vehicle } from "./vehicle.types"

export type FleetStatus = Vehicle["fleet_status"]

export const FLEET_STATUSES = [
  "quarantine",
  "attention",
  "normal",
] as const satisfies readonly FleetStatus[]

export const FLEET_STATUS_LABEL: Readonly<Record<FleetStatus, MessageKey>> = {
  quarantine: "vehicle:fleet.status.quarantine",
  attention: "vehicle:fleet.status.attention",
  normal: "vehicle:fleet.status.normal",
}

export const FLEET_STATUS_MEANING: Readonly<Record<FleetStatus, MessageKey>> = {
  quarantine: "vehicle:fleet.meaning.quarantine",
  attention: "vehicle:fleet.meaning.attention",
  normal: "vehicle:fleet.meaning.normal",
}

export const FLEET_STATUS_TONE: Readonly<Record<FleetStatus, StatusTone>> = {
  quarantine: "danger",
  attention: "warning",
  normal: "success",
}

export const FLEET_STATUS_ICON: Readonly<Record<FleetStatus, IconName>> = {
  quarantine: "quarantine",
  attention: "alert",
  normal: "success",
}
