import { clsx } from "clsx"
import type { ReactNode } from "react"
import { Icon, type IconName } from "../icon/icon"
import styles from "./chip.module.css"

export interface ChipProps {
  readonly icon: IconName
  readonly onClick?: (() => void) | undefined
  readonly title?: string | undefined
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function Chip({ icon, onClick, title, className, children }: ChipProps) {
  if (onClick === undefined)
    return (
      <span className={clsx(styles.chip, styles.static, className)}>
        <Icon name={icon} size="sm" />
        <span className={styles.label}>{children}</span>
      </span>
    )
  return (
    <button
      type="button"
      className={clsx(styles.chip, styles.action, className)}
      onClick={onClick}
      title={title}
    >
      <Icon name={icon} size="sm" />
      <span className={styles.label}>{children}</span>
    </button>
  )
}
