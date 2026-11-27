import type { ReactNode } from "react"
import { BODY_ICON, BODY_LABEL, FLEET_STATUS_LABEL, type VehicleBody } from "@/entities/vehicle"
import { useMediaQuery } from "@/shared/hooks"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Icon, RadioCards } from "@/shared/ui"
import {
  ALL_LABEL,
  BODY_FILTERS,
  type BodyFilter,
  GARAGE_FILTERS,
  type GarageFilter,
} from "../garage-filter"
import styles from "./garage-filters.module.css"

const WIDE = "(min-width: 64rem)"

interface GarageFiltersProps {
  readonly status: GarageFilter
  readonly body: BodyFilter
  readonly statusCounts: Readonly<Record<GarageFilter, number>>
  readonly bodyCounts: Readonly<Record<BodyFilter, number>>
  readonly onStatus: (value: GarageFilter) => void
  readonly onBody: (value: BodyFilter) => void
}

function Row({
  mark,
  label,
  count,
}: {
  readonly mark: ReactNode
  readonly label: string
  readonly count: string
}) {
  return (
    <span className={styles.row}>
      {mark}
      <span className={styles.label}>{label}</span>
      <span className={styles.count}>{count}</span>
    </span>
  )
}

export function GarageFilters({
  status,
  body,
  statusCounts,
  bodyCounts,
  onStatus,
  onBody,
}: GarageFiltersProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const layout = useMediaQuery(WIDE) ? "grid" : "scroll"
  return (
    <div className={styles.filters}>
      <div className={styles.block}>
        <p className={styles.title}>{t("home:filter.status")}</p>
        <RadioCards
          label={t("home:filter.status")}
          value={status}
          onChange={onStatus}
          layout={layout}
          options={GARAGE_FILTERS.map((value) => ({
            value,
            content: (
              <Row
                mark={<span className={styles.dot} data-status={value} aria-hidden="true" />}
                label={t(value === "all" ? ALL_LABEL : FLEET_STATUS_LABEL[value])}
                count={format.integer(statusCounts[value])}
              />
            ),
          }))}
        />
      </div>
      <div className={styles.block}>
        <p className={styles.title}>{t("home:filter.body")}</p>
        <RadioCards
          label={t("home:filter.body")}
          value={body}
          onChange={onBody}
          layout={layout}
          options={BODY_FILTERS.map((value) => ({
            value,
            content: (
              <Row
                mark={
                  <Icon
                    name={value === "all" ? "fleet" : BODY_ICON[value as VehicleBody]}
                    size="sm"
                  />
                }
                label={t(value === "all" ? ALL_LABEL : BODY_LABEL[value as VehicleBody])}
                count={format.integer(bodyCounts[value])}
              />
            ),
          }))}
        />
      </div>
    </div>
  )
}
