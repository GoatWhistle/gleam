import { Link, useLocation } from "react-router"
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

function activeSection(pathname: string): string {
  if (pathname === "/fleet") return "/fleet"
  if (pathname === "/inspection" || pathname.endsWith("/camera")) return "/inspection"
  return "/"
}

export function AppHeader() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeSection(pathname)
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
