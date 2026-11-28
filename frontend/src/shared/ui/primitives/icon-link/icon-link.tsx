import { clsx } from "clsx"
import { Link, type To } from "react-router"
import { Icon, type IconName } from "../icon/icon"
import styles from "./icon-link.module.css"

export interface IconLinkProps {
  readonly to: To
  readonly icon: IconName
  readonly label: string
  readonly className?: string | undefined
}

export function IconLink({ to, icon, label, className }: IconLinkProps) {
  return (
    <Link
      to={to}
      viewTransition
      className={clsx(styles.link, className)}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} />
    </Link>
  )
}
