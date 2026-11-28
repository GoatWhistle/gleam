import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { useInputModality, useSlidingIndicator } from "@/shared/motion"
import { Icon } from "@/shared/ui"
import { activeSection, SECTIONS } from "../app-sections"
import styles from "./tab-bar.module.css"

function typingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && !["checkbox", "radio"].includes(target.type))
  )
}

function useTyping(): boolean {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const onFocus = (event: FocusEvent) => setTyping(typingTarget(event.target))
    const onBlur = () => setTyping(false)
    document.addEventListener("focusin", onFocus)
    document.addEventListener("focusout", onBlur)
    return () => {
      document.removeEventListener("focusin", onFocus)
      document.removeEventListener("focusout", onBlur)
    }
  }, [])
  return typing
}

export function TabBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeSection(pathname) ?? ""
  const modality = useInputModality()
  const typing = useTyping()
  const { listRef, indicatorRef, itemRef } = useSlidingIndicator<HTMLElement>(active, {
    instant: modality.instant,
    radiusToken: "--radius-lg",
    block: true,
  })
  return (
    <nav
      ref={listRef}
      className={styles.bar}
      data-hidden={typing || undefined}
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
