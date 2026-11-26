import { clsx } from "clsx"
import { type ReactNode, useState } from "react"
import { Swap } from "../../../motion"
import { areas, bridges, frameStyle, place, segments, xOf, yOf } from "./chart-geometry"
import styles from "./line-chart.module.css"

export interface ChartPoint {
  readonly key: string
  readonly label: string
  readonly value: number | null
  readonly valueText: string
  readonly gapText?: string | undefined
  readonly summary?: string | undefined
  readonly detail?: ReactNode
}

export interface ChartChoice {
  readonly label: string
  readonly value: string
  readonly onChange: (key: string) => void
}

export interface ChartTick {
  readonly value: number
  readonly label: string
}

export interface LineChartProps {
  readonly title: string
  readonly points: readonly ChartPoint[]
  readonly threshold?: { readonly value: number; readonly label: string } | undefined
  readonly ticks?: readonly ChartTick[] | undefined
  readonly choice?: ChartChoice | undefined
}

interface LayerProps {
  readonly points: readonly ChartPoint[]
  readonly className: string
}

function Layer({ points, className }: LayerProps) {
  return (
    <div className={className}>
      <svg
        className={styles.lines}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {areas(points).map((shape) => (
          <polygon key={shape} className={styles.area} points={shape} />
        ))}
        {bridges(points).map((run) => (
          <polyline key={run} className={styles.bridge} points={run} />
        ))}
        {segments(points).map((run) => (
          <polyline key={run} className={styles.line} points={run} />
        ))}
      </svg>
      {points.map((point, index) =>
        point.value === null ? null : (
          <span
            key={point.key}
            className={styles.dot}
            style={place(xOf(index, points.length), yOf(point.value))}
          />
        ),
      )}
    </div>
  )
}

export function LineChart({ title, points, threshold, ticks = [], choice }: LineChartProps) {
  const [pointer, setPointer] = useState(false)
  const index = choice === undefined ? -1 : points.findIndex((p) => p.key === choice.value)
  const current = points[index]
  return (
    <figure className={styles.chart}>
      <figcaption className="visually-hidden">{title}</figcaption>
      <div
        className={styles.frame}
        data-pointer={pointer || undefined}
        style={frameStyle(points, index)}
      >
        <div className={styles.plot} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick.value} className={styles.grid} style={place(0, yOf(tick.value))}>
              <span className={styles.gridLabel}>{tick.label}</span>
            </span>
          ))}
          {threshold === undefined ? null : (
            <span className={styles.threshold} style={place(0, yOf(threshold.value))}>
              <span className={styles.thresholdLabel}>{threshold.label}</span>
            </span>
          )}
          <Layer points={points} className={clsx(styles.layer, current && styles.muted)} />
          {current === undefined ? null : (
            <>
              <Layer points={points} className={clsx(styles.layer, styles.reveal)} />
              <span className={styles.cursor} />
              <span className={styles.marker} data-empty={current.value === null || undefined}>
                <span className={styles.knob}>
                  <span className={styles.tip}>
                    <span className={styles.tipValue}>{current.valueText || current.gapText}</span>
                    <span className={styles.tipLabel}>{current.label}</span>
                  </span>
                </span>
              </span>
            </>
          )}
        </div>
        <div className={styles.axis} aria-hidden="true">
          {points.map((point, at) => (
            <span
              key={point.key}
              className={styles.tick}
              data-current={at === index || undefined}
              style={place(xOf(at, points.length), 0)}
            >
              {point.label}
              {point.value === null ? <span className={styles.gap}>{point.gapText}</span> : null}
            </span>
          ))}
        </div>
        {choice === undefined || points.length < 2 ? null : (
          <input
            className={styles.scrubber}
            type="range"
            min={0}
            max={points.length - 1}
            step={1}
            value={Math.max(0, index)}
            aria-label={choice.label}
            aria-valuetext={current?.summary ?? current?.label}
            onPointerDown={() => setPointer(true)}
            onKeyDown={() => setPointer(false)}
            onChange={(event) => {
              const next = points[Number(event.target.value)]
              if (next !== undefined) choice.onChange(next.key)
            }}
          />
        )}
      </div>
      {current?.detail === undefined ? null : (
        <Swap swapKey={current.key} as="div" className={styles.detail}>
          {current.detail}
        </Swap>
      )}
    </figure>
  )
}
