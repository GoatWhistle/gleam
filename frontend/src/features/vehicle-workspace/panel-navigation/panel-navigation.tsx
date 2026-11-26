import { NavLink } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import styles from "./panel-navigation.module.css"

const PANELS = ["chat", "scanner", "order"] as const
export type WorkspacePanel = (typeof PANELS)[number]

interface PanelNavigationProps {
  readonly id: string
}

export function PanelNavigation({ id }: PanelNavigationProps) {
  const { t } = useTranslation()
  const base = id ? `/vehicles/${encodeURIComponent(id)}` : "/diagnostics"
  return (
    <nav className={styles.nav} aria-label={t("vehicle:navigation")}>
      {PANELS.map((item) => (
        <NavLink
          key={item}
          end
          viewTransition
          to={item === "chat" ? base : `${base}/${item}`}
          className={() => styles.link}
        >
          <Icon name={item} size="sm" />
          {t(`vehicle:panels.${item}`)}
        </NavLink>
      ))}
    </nav>
  )
}
