import { Link } from "react-router"
import { FleetStatusBadge, type VehicleDetail, VehicleIcon, vehicleName } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, Icon, IconButton } from "@/shared/ui"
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
      <Link to={backTo} viewTransition className={styles.back} aria-label={back} title={back}>
        <Icon name="back" />
      </Link>
      <VehicleIcon vehicleType={vehicle.vehicle_type} />
      <div className={styles.text}>
        <h1 className={styles.name}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
        </h1>
        <p className={styles.meta}>
          <span className={styles.garage}>
            <span className="visually-hidden">{t("vehicle:field.garage")}</span>
            <DataText tagged={false}>{vehicle.garage_no}</DataText>
          </span>
          <FleetStatusBadge status={vehicle.fleet_status} />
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
