import { Link, type To } from "react-router"
import { useInputModality, useSlidingIndicator } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./tab-links.module.css"

export interface TabLink {
  readonly key: string
  readonly to: To
  readonly label: string
  readonly icon: IconName
  readonly current: boolean
}

export interface TabLinksProps {
  readonly label: string
  readonly items: readonly TabLink[]
}

export function TabLinks({ label, items }: TabLinksProps) {
  const modality = useInputModality()
  const current = items.find((item) => item.current)?.key ?? ""
  const { listRef, indicatorRef, itemRef } = useSlidingIndicator<HTMLElement>(current, {
    instant: modality.instant,
    radiusToken: "--radius-xs",
  })
  return (
    <nav
      ref={listRef}
      className={styles.tabs}
      aria-label={label}
      onKeyDown={modality.onKeyDown}
      onPointerDown={modality.onPointerDown}
    >
      {items.map((item) => (
        <Link
          key={item.key}
          ref={itemRef(item.key)}
          to={item.to}
          viewTransition
          className={styles.tab}
          aria-current={item.current ? "page" : undefined}
        >
          <Icon name={item.icon} size="sm" />
          {item.label}
        </Link>
      ))}
      <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />
    </nav>
  )
}
