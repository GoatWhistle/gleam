import type { CSSProperties } from "react"
import styles from "./line-chart.module.css"

export interface ChartPoint {
  readonly key: string
  readonly label: string
  readonly value: number | null
  readonly valueText: string
  readonly gapText?: string | undefined
}

export interface LineChartProps {
  readonly title: string
  readonly points: readonly ChartPoint[]
  readonly threshold?: { readonly value: number; readonly label: string } | undefined
}

const EDGE = 8
const SPAN = 100 - EDGE * 2

function xOf(index: number, count: number): number {
  return count <= 1 ? 50 : EDGE + (SPAN * index) / (count - 1)
}

function yOf(value: number): number {
  return (1 - Math.min(1, Math.max(0, value))) * 100
}

function segments(points: readonly ChartPoint[]): string[] {
  const runs: string[][] = [[]]
  points.forEach((point, index) => {
    if (point.value === null) runs.push([])
    else runs.at(-1)?.push(`${xOf(index, points.length)},${yOf(point.value)}`)
  })
  return runs.filter((run) => run.length > 1).map((run) => run.join(" "))
}

function place(x: number, y: number): CSSProperties {
  return { "--x": `${x}%`, "--y": `${y}%` } as CSSProperties
}

export function LineChart({ title, points, threshold }: LineChartProps) {
  const lastIndex = points.findLastIndex((point) => point.value !== null)
  return (
    <figure className={styles.chart}>
      <figcaption className="visually-hidden">{title}</figcaption>
      <div className={styles.plot} aria-hidden="true">
        <svg
          className={styles.lines}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {threshold === undefined ? null : (
            <line
              className={styles.threshold}
              x1="0"
              x2="100"
              y1={yOf(threshold.value)}
              y2={yOf(threshold.value)}
            />
          )}
          {segments(points).map((run) => (
            <polyline key={run} className={styles.line} points={run} />
          ))}
        </svg>
        {threshold === undefined ? null : (
          <span className={styles.thresholdLabel} style={place(100, yOf(threshold.value))}>
            {threshold.label}
          </span>
        )}
        {points.map((point, index) =>
          point.value === null ? (
            <span
              key={point.key}
              className={styles.gap}
              style={place(xOf(index, points.length), 100)}
            >
              {point.gapText}
            </span>
          ) : (
            <span
              key={point.key}
              className={styles.dot}
              data-last={index === lastIndex || undefined}
              style={place(xOf(index, points.length), yOf(point.value))}
              title={`${point.label}: ${point.valueText}`}
            >
              {index === lastIndex ? <span className={styles.value}>{point.valueText}</span> : null}
            </span>
          ),
        )}
      </div>
      <div className={styles.axis} aria-hidden="true">
        {points.map((point, index) => (
          <span key={point.key} className={styles.tick} style={place(xOf(index, points.length), 0)}>
            {point.label}
          </span>
        ))}
      </div>
    </figure>
  )
}
