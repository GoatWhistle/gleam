import { Link, useLocation } from "react-router"
import { LocaleSwitch } from "@/features/locale-switch"
import { ThemeSwitch } from "@/features/theme-switch"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { BrandLogo } from "@/shared/ui/brand/brand-logo"
import styles from "./app-header.module.css"

const sections = [
  { to: "/", key: "garage", icon: "vehicle" },
  { to: "/diagnostics", key: "diagnostics", icon: "scanner" },
  { to: "/inspection", key: "inspection", icon: "camera" },
] as const

export function AppHeader() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = pathname.startsWith("/vehicles/")
    ? pathname.endsWith("/camera")
      ? "/inspection"
      : "/diagnostics"
    : pathname.split("/").slice(0, 2).join("/")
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
