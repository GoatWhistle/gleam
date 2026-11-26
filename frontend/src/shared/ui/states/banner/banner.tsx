import { clsx } from "clsx"
import type { ReactNode } from "react"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./banner.module.css"

export type BannerTone = "info" | "warning" | "danger" | "success" | "agent"

const TONE_CLASS: Readonly<Record<BannerTone, string | undefined>> = {
  info: styles.info,
  warning: styles.warning,
  danger: styles.danger,
  success: styles.success,
  agent: styles.agent,
}

export interface BannerProps {
  readonly tone: BannerTone
  readonly icon: IconName
  readonly title?: ReactNode
  readonly action?: ReactNode
  readonly live?: boolean
  readonly className?: string | undefined
  readonly children?: ReactNode
}

export function Banner({
  tone,
  icon,
  title,
  action,
  live = false,
  className,
  children,
}: BannerProps) {
  return (
    <div
      className={clsx(styles.banner, TONE_CLASS[tone], className)}
      role={live ? (tone === "danger" ? "alert" : "status") : undefined}
      data-motion="fade"
    >
      <Icon name={icon} size="sm" className={styles.icon} />
      <div className={styles.text}>
        {title === undefined ? null : <p className={styles.title}>{title}</p>}
        {children}
      </div>
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  )
}
