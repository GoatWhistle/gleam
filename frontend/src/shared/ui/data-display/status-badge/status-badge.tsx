import { clsx } from "clsx"
import type { ReactNode } from "react"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./status-badge.module.css"

export type StatusTone = "success" | "warning" | "danger" | "neutral" | "agent"

export type StatusSize = "regular" | "large"

const TONE_CLASS: Readonly<Record<StatusTone, string | undefined>> = {
  success: styles.success,
  warning: styles.warning,
  danger: styles.danger,
  neutral: styles.neutral,
  agent: styles.agent,
}

const SIZE_CLASS: Readonly<Record<StatusSize, string | undefined>> = {
  regular: undefined,
  large: styles.large,
}

export interface StatusBadgeProps {
  readonly tone: StatusTone
  readonly icon: IconName
  readonly size?: StatusSize
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function StatusBadge({
  tone,
  icon,
  size = "regular",
  className,
  children,
}: StatusBadgeProps) {
  return (
    <span className={clsx(styles.badge, TONE_CLASS[tone], SIZE_CLASS[size], className)}>
      <Icon name={icon} size={size === "large" ? "md" : "sm"} />
      <span className={styles.text}>{children}</span>
    </span>
  )
}
