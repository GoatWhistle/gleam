import { VehicleScene } from "@/entities/scene3d"
import {
  BODY_LABEL,
  checkState,
  FleetStatusBadge,
  FUEL_LABEL,
  fuelKind,
  useSelectedCheck,
  type VehicleDetail,
  VehicleIcon,
  vehicleBody,
  vehicleName,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Chip, DataText, Icon } from "@/shared/ui"
import styles from "./vehicle-identity.module.css"

interface VehicleIdentityProps {
  readonly vehicle: VehicleDetail
}

export function VehicleIdentity({ vehicle }: VehicleIdentityProps) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  const body = vehicleBody(vehicle.vehicle_type)
  const fuel = fuelKind(vehicle.fuel)
  const bodyText = body === null ? vehicle.vehicle_type : t(BODY_LABEL[body])
  const fuelText = fuel === null ? vehicle.fuel : t(FUEL_LABEL[fuel])
  const name = vehicleName(vehicle)
  const anomaly = checkState(selected) === "anomaly"
  return (
    <header className={styles.identity}>
      <VehicleIcon vehicleType={vehicle.vehicle_type} size="large" />
      <div className={styles.name}>
        <h1 className={styles.title}>
          <DataText tagged={false}>{name}</DataText>
        </h1>
        <p className={styles.position}>
          <span className={styles.plate}>
            <span className="visually-hidden">{t("vehicle:field.plate")}</span>
            {vehicle.vehicle_id}
          </span>
          <span className={styles.status}>
            <span className="visually-hidden">{t("vehicle:fleet.label")}</span>
            <FleetStatusBadge status={vehicle.fleet_status} />
          </span>
        </p>
      </div>
      <VehicleScene
        shape={body}
        label={t("vehicle:scene.vehicle", { name })}
        faultCode={anomaly ? (selected?.anomaly_type ?? null) : null}
        className={styles.scene}
        header={
          <>
            <span className={styles.kind}>{bodyText}</span>
            <span className={styles.garage}>
              <span className="visually-hidden">{t("vehicle:field.garage")}</span>
              <DataText tagged={false}>{vehicle.garage_no}</DataText>
            </span>
          </>
        }
        footer={
          <dl className={styles.specs}>
            <div className={styles.spec}>
              <dt className={styles.term}>
                <Icon name="engine" size="sm" />
                {t("vehicle:field.engine")}
              </dt>
              <dd className={styles.value}>
                <DataText tagged={false}>{vehicle.engine_model}</DataText>
              </dd>
            </div>
            <div className={styles.spec}>
              <dt className={styles.term}>
                <Icon name="fuel" size="sm" />
                {t("vehicle:field.fuel")}
              </dt>
              <dd className={styles.value}>{fuelText}</dd>
            </div>
          </dl>
        }
      />
      <ul className={styles.chips} data-scene={body === null ? undefined : true}>
        <li>
          <Chip icon="garage" title={t("vehicle:field.garage")}>
            {vehicle.garage_no}
          </Chip>
        </li>
        <li>
          <Chip icon="engine" title={t("vehicle:field.engine")}>
            {vehicle.engine_model}
          </Chip>
        </li>
        <li>
          <Chip icon="fuel" title={t("vehicle:field.fuel")}>
            {fuelText}
          </Chip>
        </li>
        <li>
          <Chip icon="vehicle" title={t("vehicle:field.body")}>
            {bodyText}
          </Chip>
        </li>
      </ul>
    </header>
  )
}
