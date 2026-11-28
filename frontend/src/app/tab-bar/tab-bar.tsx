import { Link, useLocation } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { useInputModality, useSlidingIndicator } from "@/shared/motion"
import { Icon } from "@/shared/ui"
import { activeSection, SECTIONS } from "../app-sections"
import styles from "./tab-bar.module.css"

export function TabBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeSection(pathname) ?? ""
  const modality = useInputModality()
  const { listRef, indicatorRef, itemRef } = useSlidingIndicator<HTMLElement>(active, {
    instant: modality.instant,
    radiusToken: "--radius-lg",
    block: true,
  })
  return (
    <nav
      ref={listRef}
      className={styles.bar}
      aria-label={t("common:shell.navigation")}
      onKeyDown={modality.onKeyDown}
      onPointerDown={modality.onPointerDown}
    >
      <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />
      {SECTIONS.map(({ to, key, icon }) => (
        <Link
          key={key}
          ref={itemRef(to)}
          to={to}
          viewTransition
          className={styles.item}
          aria-current={active === to ? "page" : undefined}
        >
          <Icon name={icon} size="md" />
          {t(`common:shell.${key}`)}
        </Link>
      ))}
    </nav>
  )
}
