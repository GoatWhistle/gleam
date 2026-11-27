import type { CSSProperties } from "react"
import { FLEET_STATUS_LABEL, type FleetWeek, useFleetTimeline } from "@/entities/vehicle"
import { type MessageKey, useErrorText, useFormatters, useTranslation } from "@/shared/i18n"
import { Card, ErrorState, Skeleton } from "@/shared/ui"
import { countStyle } from "../status-bar"
import styles from "./timeline-card.module.css"

const PARTS = ["quarantine", "attention", "normal", "unchecked"] as const

type Part = (typeof PARTS)[number]

const PART_LABEL: Readonly<Record<Part, MessageKey>> = {
  ...FLEET_STATUS_LABEL,
  unchecked: "fleet:timeline.unchecked",
}

const TICK_EVERY = 4

function columnStyle(index: number): CSSProperties {
  return { "--column": index } as CSSProperties
}

function Legend() {
  const { t } = useTranslation()
  return (
    <ul className={styles.legend} aria-hidden="true">
      {PARTS.map((part) => (
        <li key={part} className={styles.key}>
          <span className={styles.swatch} data-part={part} />
          {t(PART_LABEL[part])}
        </li>
      ))}
    </ul>
  )
}

function Columns({ weeks }: { readonly weeks: readonly FleetWeek[] }) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <figure className={styles.chart}>
      <figcaption className="visually-hidden">{t("fleet:timeline.title")}</figcaption>
      <ol className={styles.columns}>
        {weeks.map((week, index) => (
          <li key={week.week_end} className={styles.column} style={columnStyle(index)}>
            <span className={styles.peek} aria-hidden="true">
              {format.integer(week.quarantine)}
            </span>
            <span className={styles.stack} aria-hidden="true">
              {PARTS.map((part) =>
                week[part] > 0 ? (
                  <span
                    key={part}
                    className={styles.segment}
                    data-part={part}
                    style={countStyle(week[part])}
                  />
                ) : null,
              )}
            </span>
            <span
              className={styles.tick}
              aria-hidden="true"
              data-shown={index % TICK_EVERY === 0 || index === weeks.length - 1 || undefined}
            >
              {format.day(week.week_end)}
            </span>
            <span className="visually-hidden">
              {t("fleet:timeline.week", {
                day: format.day(week.week_end),
                quarantine: format.integer(week.quarantine),
                attention: format.integer(week.attention),
                normal: format.integer(week.normal),
                unchecked: format.integer(week.unchecked),
              })}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  )
}

function useChangeText(weeks: readonly FleetWeek[] | undefined): string | undefined {
  const { t } = useTranslation()
  const format = useFormatters()
  const now = weeks?.at(-1)
  const before = weeks?.at(-2)
  if (now === undefined || before === undefined) return undefined
  return t("fleet:timeline.change", {
    now: format.integer(now.quarantine),
    day: format.day(before.week_end),
    before: format.integer(before.quarantine),
  })
}

function TimelineBody({ query }: { readonly query: ReturnType<typeof useFleetTimeline> }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  if (query.isPending) return <Skeleton shape="block" />
  if (!query.data)
    return (
      <ErrorState
        title={t("fleet:timeline.unavailable")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  if (query.data.length === 0) return <p className={styles.empty}>{t("fleet:timeline.empty")}</p>
  return (
    <>
      <Columns weeks={query.data} />
      <Legend />
    </>
  )
}

export function TimelineCard() {
  const { t } = useTranslation()
  const query = useFleetTimeline()
  const change = useChangeText(query.data)
  return (
    <Card
      title={t("fleet:timeline.title")}
      description={
        change === undefined ? undefined : <span className={styles.change}>{change}</span>
      }
      motionIndex={0}
    >
      <TimelineBody query={query} />
    </Card>
  )
}
