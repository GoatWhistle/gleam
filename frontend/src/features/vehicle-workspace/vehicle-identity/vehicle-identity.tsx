import { type VehicleDetail, VehiclePortrait } from "@/entities/vehicle"
import { useLocale, useTranslation } from "@/shared/i18n"
import styles from "./vehicle-identity.module.css"

interface VehicleIdentityProps {
  readonly vehicle: VehicleDetail
}

export function VehicleIdentity({ vehicle }: VehicleIdentityProps) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const symptom = locale === "en" ? vehicle.symptom_en : vehicle.symptom
  return (
    <header className={styles.identity}>
      <div className={styles.name}>
        <h1>{vehicle.model}</h1>
        <p className={styles.plate}>{vehicle.plate}</p>
      </div>
      <div className={styles.portrait}>
        <VehiclePortrait portrait={vehicle.portrait} />
      </div>
      <dl className={styles.fields}>
        <div>
          <dt>{t("vehicle:identity.year")}</dt>
          <dd>{vehicle.year}</dd>
        </div>
        {vehicle.vin_suffix ? (
          <div>
            <dt>{t("vehicle:identity.vin")}</dt>
            <dd>{vehicle.vin_suffix}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("vehicle:identity.status")}</dt>
          <dd>{t(`vehicle:status.${vehicle.status}`)}</dd>
        </div>
      </dl>
      {symptom ? <p className={styles.symptom}>{symptom}</p> : null}
    </header>
  )
}
