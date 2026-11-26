import { useTranslation } from "@/shared/i18n"
import { StatusBadge, type StatusSize } from "@/shared/ui"
import {
  FLEET_STATUS_ICON,
  FLEET_STATUS_LABEL,
  FLEET_STATUS_TONE,
  type FleetStatus,
} from "../fleet-status"

interface FleetStatusBadgeProps {
  readonly status: FleetStatus
  readonly size?: StatusSize
}

export function FleetStatusBadge({ status, size = "regular" }: FleetStatusBadgeProps) {
  const { t } = useTranslation()
  return (
    <StatusBadge tone={FLEET_STATUS_TONE[status]} icon={FLEET_STATUS_ICON[status]} size={size}>
      {t(FLEET_STATUS_LABEL[status])}
    </StatusBadge>
  )
}
