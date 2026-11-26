import type { Locale } from "./locale"
import enCommon from "./locales/en/common.json"
import enErrors from "./locales/en/errors.json"
import enFleet from "./locales/en/fleet.json"
import enHealth from "./locales/en/health.json"
import enHistory from "./locales/en/history.json"
import enHome from "./locales/en/home.json"
import enInspection from "./locales/en/inspection.json"
import enManual from "./locales/en/manual.json"
import enTicket from "./locales/en/ticket.json"
import enVehicle from "./locales/en/vehicle.json"
import enWorkspace from "./locales/en/workspace.json"
import ruCommon from "./locales/ru/common.json"
import ruErrors from "./locales/ru/errors.json"
import ruFleet from "./locales/ru/fleet.json"
import ruHealth from "./locales/ru/health.json"
import ruHistory from "./locales/ru/history.json"
import ruHome from "./locales/ru/home.json"
import ruInspection from "./locales/ru/inspection.json"
import ruManual from "./locales/ru/manual.json"
import ruTicket from "./locales/ru/ticket.json"
import ruVehicle from "./locales/ru/vehicle.json"
import ruWorkspace from "./locales/ru/workspace.json"

export const NAMESPACES = [
  "common",
  "errors",
  "fleet",
  "health",
  "history",
  "home",
  "inspection",
  "manual",
  "ticket",
  "vehicle",
  "workspace",
] as const

export type Namespace = (typeof NAMESPACES)[number]

export const DEFAULT_NAMESPACE: Namespace = "common"

const en = {
  common: enCommon,
  errors: enErrors,
  fleet: enFleet,
  health: enHealth,
  history: enHistory,
  home: enHome,
  inspection: enInspection,
  manual: enManual,
  ticket: enTicket,
  vehicle: enVehicle,
  workspace: enWorkspace,
}

const ru = {
  common: ruCommon,
  errors: ruErrors,
  fleet: ruFleet,
  health: ruHealth,
  history: ruHistory,
  home: ruHome,
  inspection: ruInspection,
  manual: ruManual,
  ticket: ruTicket,
  vehicle: ruVehicle,
  workspace: ruWorkspace,
}

export type Dictionary = typeof en

export const resources = { en, ru } satisfies Record<Locale, Record<Namespace, object>>
