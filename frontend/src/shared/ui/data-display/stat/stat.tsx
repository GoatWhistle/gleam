import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./stat.module.css"

export type StatTone = "default" | "danger"

const TONE_CLASS: Readonly<Record<StatTone, string | undefined>> = {
  default: undefined,
  danger: styles.danger,
}

export interface StatProps {
  readonly value: string
  readonly label?: ReactNode
  readonly caption?: ReactNode
  readonly tone?: StatTone
}

export function Stat({ value, label, caption, tone = "default" }: StatProps) {
  return (
    <span className={styles.stat}>
      {label === undefined ? null : <span className={styles.label}>{label}</span>}
      <span className={clsx(styles.value, TONE_CLASS[tone])}>{value}</span>
      {caption === undefined ? null : <span className={styles.caption}>{caption}</span>}
    </span>
  )
}
