import { clsx } from "clsx"
import type { ReactNode } from "react"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./empty-state.module.css"

export type EmptyStateSize = "regular" | "compact"

const SIZE_CLASS: Readonly<Record<EmptyStateSize, string | undefined>> = {
  regular: undefined,
  compact: styles.compact,
}

const ICON_SIZE: Readonly<Record<EmptyStateSize, "lg" | "xl">> = {
  regular: "xl",
  compact: "lg",
}

export interface EmptyStateProps {
  readonly title: string
  readonly description?: string | undefined
  readonly icon: IconName
  readonly action?: ReactNode
  readonly size?: EmptyStateSize
  readonly className?: string | undefined
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  size = "regular",
  className,
}: EmptyStateProps) {
  return (
    <div className={clsx(styles.empty, SIZE_CLASS[size], className)} data-motion="fade">
      <Icon name={icon} size={ICON_SIZE[size]} className={styles.icon} />
      <p className={styles.title}>{title}</p>
      {description === undefined ? null : <p className={styles.description}>{description}</p>}
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  )
}
