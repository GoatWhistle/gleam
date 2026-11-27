import type { Vehicle } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Card } from "@/shared/ui"
import { fleetReasons } from "../fleet-reasons"
import styles from "./fleet-reason-list.module.css"

interface FleetReasonListProps {
  readonly vehicle: Vehicle
}

export function FleetReasonList({ vehicle }: FleetReasonListProps) {
  const { t } = useTranslation()
  const reasons = fleetReasons(vehicle)
  if (reasons.length === 0) return null
  return (
    <Card variant="plain" titleSize="compact" title={t("fleet:reasons")}>
      <ul className={styles.reasons}>
        {reasons.map((reason) => (
          <li key={reason} className={styles.reason}>
            {t(reason)}
          </li>
        ))}
      </ul>
    </Card>
  )
}
