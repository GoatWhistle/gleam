import { FleetStatusBadge, type VehicleDetail, VehicleIcon, vehicleName } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, IconButton, IconLink } from "@/shared/ui"
import styles from "./vehicle-bar.module.css"

interface VehicleBarProps {
  readonly vehicle: VehicleDetail
  readonly backTo: string
  readonly backLabel: string
  readonly onAbout: () => void
}

export function VehicleBar({ vehicle, backTo, backLabel, onAbout }: VehicleBarProps) {
  const { t } = useTranslation()
  const back = t("workspace:bar.back", { place: backLabel })
  return (
    <header className={styles.bar}>
      <IconLink to={backTo} icon="back" label={back} className={styles.back} />
      <span className={styles.avatar}>
        <VehicleIcon vehicleType={vehicle.vehicle_type} />
      </span>
      <div className={styles.text}>
        <h1 className={styles.name}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
        </h1>
        <p className={styles.meta}>
          <span className={styles.garage}>
            <span className="visually-hidden">{t("vehicle:field.garage")}</span>
            <DataText tagged={false}>{vehicle.garage_no}</DataText>
          </span>
          <span className={styles.status}>
            <FleetStatusBadge status={vehicle.fleet_status} />
          </span>
        </p>
      </div>
      <IconButton
        icon="info"
        label={t("workspace:bar.about")}
        onClick={onAbout}
        className={styles.about}
      />
    </header>
  )
}
