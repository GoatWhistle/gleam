import type { Locale } from "./locale"
import enCommon from "./locales/en/common.json"
import enErrors from "./locales/en/errors.json"
import enFleet from "./locales/en/fleet.json"
import enHealth from "./locales/en/health.json"
import enHistory from "./locales/en/history.json"
import enHome from "./locales/en/home.json"
import enManual from "./locales/en/manual.json"
import enTicket from "./locales/en/ticket.json"
import enVehicle from "./locales/en/vehicle.json"
import enWorkspace from "./locales/en/workspace.json"
import hiCommon from "./locales/hi/common.json"
import hiErrors from "./locales/hi/errors.json"
import hiFleet from "./locales/hi/fleet.json"
import hiHealth from "./locales/hi/health.json"
import hiHistory from "./locales/hi/history.json"
import hiHome from "./locales/hi/home.json"
import hiManual from "./locales/hi/manual.json"
import hiTicket from "./locales/hi/ticket.json"
import hiVehicle from "./locales/hi/vehicle.json"
import hiWorkspace from "./locales/hi/workspace.json"
import kkCommon from "./locales/kk/common.json"
import kkErrors from "./locales/kk/errors.json"
import kkFleet from "./locales/kk/fleet.json"
import kkHealth from "./locales/kk/health.json"
import kkHistory from "./locales/kk/history.json"
import kkHome from "./locales/kk/home.json"
import kkManual from "./locales/kk/manual.json"
import kkTicket from "./locales/kk/ticket.json"
import kkVehicle from "./locales/kk/vehicle.json"
import kkWorkspace from "./locales/kk/workspace.json"
import kyCommon from "./locales/ky/common.json"
import kyErrors from "./locales/ky/errors.json"
import kyFleet from "./locales/ky/fleet.json"
import kyHealth from "./locales/ky/health.json"
import kyHistory from "./locales/ky/history.json"
import kyHome from "./locales/ky/home.json"
import kyManual from "./locales/ky/manual.json"
import kyTicket from "./locales/ky/ticket.json"
import kyVehicle from "./locales/ky/vehicle.json"
import kyWorkspace from "./locales/ky/workspace.json"
import ruCommon from "./locales/ru/common.json"
import ruErrors from "./locales/ru/errors.json"
import ruFleet from "./locales/ru/fleet.json"
import ruHealth from "./locales/ru/health.json"
import ruHistory from "./locales/ru/history.json"
import ruHome from "./locales/ru/home.json"
import ruManual from "./locales/ru/manual.json"
import ruTicket from "./locales/ru/ticket.json"
import ruVehicle from "./locales/ru/vehicle.json"
import ruWorkspace from "./locales/ru/workspace.json"
import uzCommon from "./locales/uz/common.json"
import uzErrors from "./locales/uz/errors.json"
import uzFleet from "./locales/uz/fleet.json"
import uzHealth from "./locales/uz/health.json"
import uzHistory from "./locales/uz/history.json"
import uzHome from "./locales/uz/home.json"
import uzManual from "./locales/uz/manual.json"
import uzTicket from "./locales/uz/ticket.json"
import uzVehicle from "./locales/uz/vehicle.json"
import uzWorkspace from "./locales/uz/workspace.json"

export const NAMESPACES = [
  "common",
  "errors",
  "fleet",
  "health",
  "history",
  "home",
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
  manual: ruManual,
  ticket: ruTicket,
  vehicle: ruVehicle,
  workspace: ruWorkspace,
}

const uz = {
  common: uzCommon,
  errors: uzErrors,
  fleet: uzFleet,
  health: uzHealth,
  history: uzHistory,
  home: uzHome,
  manual: uzManual,
  ticket: uzTicket,
  vehicle: uzVehicle,
  workspace: uzWorkspace,
}

const kk = {
  common: kkCommon,
  errors: kkErrors,
  fleet: kkFleet,
  health: kkHealth,
  history: kkHistory,
  home: kkHome,
  manual: kkManual,
  ticket: kkTicket,
  vehicle: kkVehicle,
  workspace: kkWorkspace,
}

const ky = {
  common: kyCommon,
  errors: kyErrors,
  fleet: kyFleet,
  health: kyHealth,
  history: kyHistory,
  home: kyHome,
  manual: kyManual,
  ticket: kyTicket,
  vehicle: kyVehicle,
  workspace: kyWorkspace,
}

const hi = {
  common: hiCommon,
  errors: hiErrors,
  fleet: hiFleet,
  health: hiHealth,
  history: hiHistory,
  home: hiHome,
  manual: hiManual,
  ticket: hiTicket,
  vehicle: hiVehicle,
  workspace: hiWorkspace,
}

export type Dictionary = typeof en

export const resources = { en, ru, uz, kk, ky, hi } satisfies Record<Locale, Dictionary>
