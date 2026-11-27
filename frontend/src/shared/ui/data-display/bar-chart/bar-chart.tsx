import { clsx } from "clsx"
import type { CSSProperties } from "react"
import { staggerStyle } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./bar-chart.module.css"

export type BarTone = "good" | "bad" | "missing"

export interface BarDatum {
  readonly key: string
  readonly label: string
  readonly value: number | null
  readonly valueText: string
  readonly tone: BarTone
  readonly toneText: string
}

export interface BarChartProps {
  readonly title: string
  readonly bars: readonly BarDatum[]
  readonly className?: string | undefined
}

const TONE_ICON: Readonly<Record<BarTone, IconName>> = {
  good: "success",
  bad: "alert",
  missing: "minus",
}

function barStyle(value: number | null, index: number): CSSProperties {
  return {
    ...staggerStyle(index),
    "--bar-value": Math.min(1, Math.max(0, value ?? 0)),
  } as CSSProperties
}

export function BarChart({ title, bars, className }: BarChartProps) {
  return (
    <figure className={clsx(styles.chart, className)}>
      <figcaption className="visually-hidden">{title}</figcaption>
      <ol className={styles.bars}>
        {bars.map((bar, index) => (
          <li
            key={bar.key}
            className={styles.item}
            data-tone={bar.tone}
            style={barStyle(bar.value, index)}
          >
            <span className={styles.value}>
              <Icon name={TONE_ICON[bar.tone]} size="sm" className={styles.icon} />
              <span>{bar.valueText}</span>
            </span>
            <span className={styles.track} aria-hidden="true">
              <span className={styles.fill} />
            </span>
            <span className={styles.label}>{bar.label}</span>
            <span className="visually-hidden">{bar.toneText}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
