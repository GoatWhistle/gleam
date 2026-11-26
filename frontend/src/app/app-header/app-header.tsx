import { useEffect } from "react"
import { Link, matchPath, useLocation } from "react-router"
import {
  ORIGIN_PATH,
  readVehicleOrigin,
  rememberVehicleOrigin,
  type VehicleOrigin,
} from "@/entities/vehicle"
import { LocaleSwitch } from "@/features/locale-switch"
import { ThemeSwitch } from "@/features/theme-switch"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { BrandLogo } from "@/shared/ui/brand/brand-logo"
import styles from "./app-header.module.css"

const sections = [
  { to: "/", key: "garage", icon: "vehicle" },
  { to: "/fleet", key: "fleet", icon: "fleet" },
  { to: "/inspection", key: "inspection", icon: "camera" },
] as const

const LIST_ORIGIN: readonly (readonly [string, VehicleOrigin])[] = [
  ["/", "garage"],
  ["/fleet", "fleet"],
]

const INSPECTION_ROUTES = ["/inspection", "/vehicles/:vehicleId/camera"]

const VEHICLE_ROUTES = [
  "/vehicles/:vehicleId",
  "/vehicles/:vehicleId/checks",
  "/vehicles/:vehicleId/order",
]

function matches(patterns: readonly string[], pathname: string): boolean {
  return patterns.some((pattern) => matchPath(pattern, pathname) !== null)
}

function activeSection(pathname: string): string | null {
  const list = LIST_ORIGIN.find(([pattern]) => matchPath(pattern, pathname) !== null)
  if (list !== undefined) return list[0]
  if (matches(INSPECTION_ROUTES, pathname)) return "/inspection"
  if (matches(VEHICLE_ROUTES, pathname)) return ORIGIN_PATH[readVehicleOrigin()]
  return null
}

export function AppHeader() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeSection(pathname)
  useEffect(() => {
    const list = LIST_ORIGIN.find(([pattern]) => matchPath(pattern, pathname) !== null)
    if (list !== undefined) rememberVehicleOrigin(list[1])
  }, [pathname])
  return (
    <header className={styles.header}>
      <Link to="/" viewTransition className={styles.brand} aria-label={t("common:app.name")}>
        <BrandLogo />
      </Link>
      <nav className={styles.nav} aria-label={t("common:shell.navigation")}>
        {sections.map(({ to, key, icon }) => (
          <Link
            key={key}
            className={styles.item}
            to={to}
            viewTransition
            aria-current={active === to ? "page" : undefined}
          >
            <Icon name={icon} size="sm" />
            {t(`common:shell.${key}`)}
          </Link>
        ))}
      </nav>
      <div className={styles.controls}>
        <LocaleSwitch />
        <ThemeSwitch />
      </div>
    </header>
  )
}
