import { Link } from "react-router"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { staggerStyle } from "@/shared/motion"
import { DataText, Icon } from "@/shared/ui"
import { FLEET_STATUS_LABEL } from "../fleet-status"
import type { Vehicle } from "../vehicle.types"
import { VehicleIcon } from "../vehicle-icon/vehicle-icon"
import { vehicleHref } from "../vehicle-row/vehicle-row"
import { type VehicleBody, vehicleBody, vehicleName } from "../vehicle-terms"
import styles from "./vehicle-tile.module.css"

const RENDER: Readonly<Record<VehicleBody, string>> = {
  offroad: "/renders/offroad.webp",
  truck: "/renders/truck.webp",
  bus: "/renders/bus.webp",
}

interface VehicleTileProps {
  readonly vehicle: Vehicle
  readonly index: number
  readonly found?: boolean
}

export function VehicleTile({ vehicle, index, found = false }: VehicleTileProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const body = vehicleBody(vehicle.vehicle_type)
  const check = vehicle.latest_check
  const fault = check?.anomaly_title ?? null
  return (
    <Link
      to={vehicleHref(vehicle.vehicle_id)}
      viewTransition
      className={styles.tile}
      data-status={vehicle.fleet_status}
      data-found={found || undefined}
      data-layout-item
      style={staggerStyle(index)}
    >
      <span className={styles.stage}>
        <span className="visually-hidden">{t(FLEET_STATUS_LABEL[vehicle.fleet_status])}</span>
        {body === null ? (
          <VehicleIcon vehicleType={vehicle.vehicle_type} size="large" />
        ) : (
          <img
            className={styles.render}
            src={RENDER[body]}
            alt=""
            width="560"
            height="350"
            loading="lazy"
            decoding="async"
          />
        )}
      </span>
      <span className={styles.body}>
        <span className={styles.top}>
          <span className={styles.garage}>
            <span className="visually-hidden">{t("vehicle:field.garage")}</span>
            <DataText tagged={false}>{vehicle.garage_no}</DataText>
          </span>
          <span className={styles.plate}>
            <span className="visually-hidden">{t("vehicle:field.plate")}</span>
            {vehicle.vehicle_id}
          </span>
        </span>
        <span className={styles.name}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
        </span>
        <span className={styles.meta}>
          {fault === null ? (
            <span>
              {check === null
                ? t("home:noCheck")
                : t("home:checked", { date: format.day(check.checked_at) })}
            </span>
          ) : (
            <span className={styles.fault}>
              <Icon name="alert" size="sm" />
              <DataText tagged={false}>{fault}</DataText>
            </span>
          )}
        </span>
      </span>
    </Link>
  )
}
