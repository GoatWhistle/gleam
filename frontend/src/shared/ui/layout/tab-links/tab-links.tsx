import { Link, type To } from "react-router"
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
  return (
    <nav className={styles.tabs} aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.key}
          to={item.to}
          viewTransition
          className={styles.tab}
          aria-current={item.current ? "page" : undefined}
        >
          <Icon name={item.icon} size="sm" />
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
