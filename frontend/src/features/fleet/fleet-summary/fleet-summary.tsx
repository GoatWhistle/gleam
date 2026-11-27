import { FLEET_STATUS_ICON, FLEET_STATUS_LABEL, type Vehicle } from "@/entities/vehicle"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { Card, type IconName, Segmented, StatusBadge } from "@/shared/ui"
import { FLEET_FILTERS, type FleetFilter } from "../fleet-order"
import { FleetStrip } from "../fleet-strip/fleet-strip"
import styles from "./fleet-summary.module.css"

const FILTER_LABEL: Readonly<Record<FleetFilter, MessageKey>> = {
  ...FLEET_STATUS_LABEL,
  all: "fleet:summary.all",
}

const FILTER_ICON: Readonly<Record<FleetFilter, IconName>> = {
  ...FLEET_STATUS_ICON,
  all: "fleet",
}

interface FleetSummaryProps {
  readonly vehicles: readonly Vehicle[]
  readonly counts: Readonly<Record<FleetFilter, number>>
  readonly awaiting: number
  readonly value: FleetFilter
  readonly selectedId: string | undefined
  readonly onChange: (filter: FleetFilter) => void
}

function TicketNote({ quarantine, awaiting }: { quarantine: number; awaiting: number }) {
  const { t } = useTranslation()
  const format = useFormatters()
  if (quarantine === 0) return null
  if (awaiting === 0)
    return (
      <StatusBadge tone="success" icon="success">
        {t("fleet:summary.covered")}
      </StatusBadge>
    )
  return (
    <StatusBadge tone="danger" icon="order">
      {t("fleet:summary.awaiting", { count: format.integer(awaiting) })}
    </StatusBadge>
  )
}

export function FleetSummary({
  vehicles,
  counts,
  awaiting,
  value,
  selectedId,
  onChange,
}: FleetSummaryProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <Card as="div" className={styles.summary}>
      <div className={styles.controls}>
        <Segmented
          label={t("fleet:summary.legend")}
          layout="wrap"
          value={value}
          onChange={onChange}
          options={FLEET_FILTERS.map((filter) => ({
            value: filter,
            label: t(FILTER_LABEL[filter]),
            icon: FILTER_ICON[filter],
            count: format.integer(counts[filter]),
          }))}
        />
        <TicketNote quarantine={counts.quarantine} awaiting={awaiting} />
      </div>
      <FleetStrip vehicles={vehicles} filter={value} selectedId={selectedId} />
    </Card>
  )
}
