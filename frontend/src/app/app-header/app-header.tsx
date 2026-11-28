import { useEffect } from "react"
import { Link, useLocation } from "react-router"
import { rememberVehicleOrigin } from "@/entities/vehicle"
import { LocaleSwitch } from "@/features/locale-switch"
import { ThemeSwitch } from "@/features/theme-switch"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { BrandLogo } from "@/shared/ui/brand/brand-logo"
import { activeSection, isVehicleRoute, listOrigin, SECTIONS } from "../app-sections"
import styles from "./app-header.module.css"

export function AppHeader() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeSection(pathname)
  useEffect(() => {
    const origin = listOrigin(pathname)
    if (origin !== undefined) rememberVehicleOrigin(origin)
  }, [pathname])
  return (
    <header className={styles.header} data-nested={isVehicleRoute(pathname) || undefined}>
      <Link to="/" viewTransition className={styles.brand} aria-label={t("common:app.name")}>
        <BrandLogo />
      </Link>
      <nav className={styles.nav} aria-label={t("common:shell.navigation")}>
        {SECTIONS.map(({ to, key, icon }) => (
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
