import { clsx } from "clsx"
import type { CSSProperties } from "react"
import styles from "./meter.module.css"

export type MeterTone = "neutral" | "warning" | "danger"

const TONE_CLASS: Readonly<Record<MeterTone, string | undefined>> = {
  neutral: undefined,
  warning: styles.warning,
  danger: styles.danger,
}

export interface MeterMark {
  readonly value: number
  readonly label: string
}

export interface MeterProps {
  readonly label: string
  readonly value: number
  readonly valueText: string
  readonly tone?: MeterTone
  readonly mark?: MeterMark | undefined
  readonly className?: string | undefined
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function Meter({ label, value, valueText, tone = "neutral", mark, className }: MeterProps) {
  const fill = { "--meter-value": clamp(value) } as CSSProperties
  const markStyle =
    mark === undefined ? undefined : ({ "--meter-mark": clamp(mark.value) } as CSSProperties)
  const track = (
    // biome-ignore lint/a11y/useSemanticElements: a native meter cannot draw the threshold mark
    <div
      className={styles.track}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={clamp(value)}
      aria-valuetext={valueText}
    >
      <span className={styles.fill} style={fill} />
      {mark === undefined ? null : <span className={styles.mark} style={markStyle} />}
    </div>
  )
  return (
    <div className={clsx(styles.meter, TONE_CLASS[tone], className)}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{valueText}</span>
      {track}
      {mark === undefined ? null : <span className={styles.caption}>{mark.label}</span>}
    </div>
  )
}
