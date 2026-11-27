import { FLEET_STATUS_ICON, FLEET_STATUS_LABEL } from "@/entities/vehicle"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { type IconName, Segmented, type SegmentedTone } from "@/shared/ui"
import { FLEET_FILTERS, type FleetFilter } from "../fleet-order"

const FILTER_LABEL: Readonly<Record<FleetFilter, MessageKey>> = {
  ...FLEET_STATUS_LABEL,
  all: "fleet:summary.all",
}

const FILTER_ICON: Readonly<Record<FleetFilter, IconName>> = {
  ...FLEET_STATUS_ICON,
  all: "fleet",
}

const FILTER_TONE: Readonly<Record<FleetFilter, SegmentedTone | undefined>> = {
  quarantine: "danger",
  attention: "warning",
  normal: "success",
  all: undefined,
}

interface FleetSummaryProps {
  readonly counts: Readonly<Record<FleetFilter, number>>
  readonly value: FleetFilter
  readonly onChange: (filter: FleetFilter) => void
}

export function FleetSummary({ counts, value, onChange }: FleetSummaryProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <Segmented
      label={t("fleet:summary.legend")}
      layout="wrap"
      value={value}
      onChange={onChange}
      options={FLEET_FILTERS.map((filter) => ({
        value: filter,
        label: t(FILTER_LABEL[filter]),
        icon: FILTER_ICON[filter],
        tone: FILTER_TONE[filter],
        count: format.integer(counts[filter]),
      }))}
    />
  )
}
