import { Link } from "react-router"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { DataText, Icon, StatusBadge } from "@/shared/ui"
import { CheckFigures } from "../check-figures/check-figures"
import { CheckStatus } from "../check-status/check-status"
import { FaultCode } from "../fault-code/fault-code"
import type { Vehicle } from "../vehicle.types"
import { VehicleIcon } from "../vehicle-icon/vehicle-icon"
import { FUEL_LABEL, fuelKind, vehicleName } from "../vehicle-terms"
import styles from "./vehicle-row.module.css"

interface VehicleRowProps {
  readonly vehicle: Vehicle
  readonly selected?: boolean
}

export function VehicleRow({ vehicle, selected = false }: VehicleRowProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const check = vehicle.latest_check
  const fuel = fuelKind(vehicle.fuel)
  return (
    <Link
      to={`/vehicles/${encodeURIComponent(vehicle.vehicle_id)}`}
      viewTransition
      className={styles.row}
      aria-current={selected ? "page" : undefined}
    >
      <span className={styles.icon}>
        <VehicleIcon vehicleType={vehicle.vehicle_type} />
      </span>
      <span className={styles.identity}>
        <strong>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
        </strong>
        <span className={styles.registration}>
          <span className={styles.plate}>{vehicle.vehicle_id}</span>
          <span className={styles.fact}>
            <Icon name="garage" size="sm" label={t("vehicle:field.garage")} />
            <DataText tagged={false}>{vehicle.garage_no}</DataText>
          </span>
        </span>
      </span>
      <span className={styles.unit}>
        <span className={styles.fact}>
          <Icon name="engine" size="sm" label={t("vehicle:field.engine")} />
          <DataText tagged={false}>{vehicle.engine_model}</DataText>
        </span>
        <span className={styles.fact}>
          <Icon name="fuel" size="sm" label={t("vehicle:field.fuel")} />
          {fuel === null ? <DataText>{vehicle.fuel}</DataText> : t(FUEL_LABEL[fuel])}
        </span>
      </span>
      <span className={styles.check}>
        <span className={styles.status}>
          <CheckStatus check={check} />
          {check?.signal_quality === "warning" ? (
            <StatusBadge tone="warning" icon="noise">
              {t("vehicle:check.noisy")}
            </StatusBadge>
          ) : null}
          {check ? (
            <time className={styles.date} dateTime={check.checked_at}>
              {format.day(check.checked_at)}
            </time>
          ) : null}
        </span>
        {check?.status === "anomaly" ? (
          <FaultCode code={check.anomaly_type} title={check.anomaly_title} />
        ) : null}
      </span>
      <span className={styles.figures}>{check ? <CheckFigures check={check} /> : null}</span>
      <Icon name="chevron" size="sm" className={styles.arrow} />
    </Link>
  )
}
