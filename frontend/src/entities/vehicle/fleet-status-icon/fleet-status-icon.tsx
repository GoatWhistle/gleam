import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { FLEET_STATUS_ICON, FLEET_STATUS_LABEL, type FleetStatus } from "../fleet-status"
import styles from "./fleet-status-icon.module.css"

interface FleetStatusIconProps {
  readonly status: FleetStatus
}

export function FleetStatusIcon({ status }: FleetStatusIconProps) {
  const { t } = useTranslation()
  return (
    <span className={styles.status} data-status={status}>
      <Icon name={FLEET_STATUS_ICON[status]} label={t(FLEET_STATUS_LABEL[status])} />
    </span>
  )
}
