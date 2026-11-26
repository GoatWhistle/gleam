import type { Vehicle } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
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
    <span className={styles.reasons}>
      <span className="visually-hidden">{t("fleet:reasons")}</span>
      {reasons.map((reason) => (
        <span key={reason} className={styles.reason}>
          {t(reason)}
        </span>
      ))}
    </span>
  )
}
