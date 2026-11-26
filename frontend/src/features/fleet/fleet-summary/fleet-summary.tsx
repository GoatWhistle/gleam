import {
  FLEET_STATUS_ICON,
  FLEET_STATUS_LABEL,
  FLEET_STATUS_MEANING,
  FLEET_STATUS_TONE,
} from "@/entities/vehicle"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { type IconName, RadioCards, Stat, StatusBadge, type StatusTone } from "@/shared/ui"
import { FLEET_FILTERS, type FleetFilter } from "../fleet-order"

interface FilterFace {
  readonly label: MessageKey
  readonly meaning: MessageKey
  readonly tone: StatusTone
  readonly icon: IconName
}

const WHOLE_FLEET: FilterFace = {
  label: "fleet:summary.all",
  meaning: "fleet:summary.allMeaning",
  tone: "neutral",
  icon: "vehicle",
}

function faceOf(filter: FleetFilter): FilterFace {
  if (filter === "all") return WHOLE_FLEET
  return {
    label: FLEET_STATUS_LABEL[filter],
    meaning: FLEET_STATUS_MEANING[filter],
    tone: FLEET_STATUS_TONE[filter],
    icon: FLEET_STATUS_ICON[filter],
  }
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
    <RadioCards
      label={t("fleet:summary.legend")}
      layout="grid"
      value={value}
      onChange={onChange}
      options={FLEET_FILTERS.map((filter) => {
        const face = faceOf(filter)
        const alarm = filter === "quarantine" && counts[filter] > 0
        return {
          value: filter,
          content: (
            <Stat
              label={
                <StatusBadge tone={face.tone} icon={face.icon}>
                  {t(face.label)}
                </StatusBadge>
              }
              value={format.integer(counts[filter])}
              caption={t(face.meaning)}
              tone={alarm ? "danger" : "default"}
            />
          ),
        }
      })}
    />
  )
}
