import { Link } from "react-router"
import { useLocale, useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { FaultCodes } from "../fault-codes/fault-codes"
import type { Vehicle } from "../vehicle.queries"
import { VehiclePortrait } from "../vehicle-portrait/vehicle-portrait"
import styles from "./vehicle-row.module.css"

interface VehicleRowProps {
  readonly vehicle: Vehicle
}

export function VehicleRow({ vehicle }: VehicleRowProps) {
  const { locale } = useLocale()
  const { t } = useTranslation()
  return (
    <Link to={`/vehicles/${encodeURIComponent(vehicle.id)}`} viewTransition className={styles.row}>
      <div className={styles.identity}>
        <strong>{vehicle.model}</strong>
        <span className={styles.registration}>
          <span>{vehicle.plate}</span>
          <span>{vehicle.year}</span>
          <span>{t("home:vin", { suffix: vehicle.vin_suffix })}</span>
        </span>
      </div>
      <div className={styles.portrait}>
        <VehiclePortrait portrait={vehicle.portrait} />
      </div>
      <div className={styles.findings}>
        <span>{locale === "en" ? vehicle.symptom_en : vehicle.symptom}</span>
        <FaultCodes codes={vehicle.codes} />
      </div>
      <span className={styles.activity} data-status={vehicle.status}>
        <Icon name={vehicle.status} size="sm" />
        {t(`home:status.${vehicle.status}`)}
      </span>
      <Icon name="chevron" size="sm" className={styles.arrow} />
    </Link>
  )
}
